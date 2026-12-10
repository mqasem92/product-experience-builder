#!/usr/bin/env node
'use strict';
/**
 * Technical browser check of built deliverables (read-only; nothing is written). It is not visual acceptance.
 *
 *   node factory/runtime/check.js <dir> [<dir> …] [--size 1512x860] [--focus] [--jobs N] [--force]
 *
 * Incremental (W1 E3): a target whose built files (demo.html and studio.html, or guide.html), size, focus setting, browser
 * and Factory code (engine fingerprint: player, runtime, templates, this check) are unchanged since it passed is reported
 * as reused, not walked again. Only passes are remembered; --force walks every target.
 *
 * One Chromium serves every target; targets run in parallel (--jobs, default up to 3), each in its own browser context.
 * Every wait uses the deliverable's settle signal (DemoRuntime.active.settled, GuideRuntime.active.settled,
 * plus no running finite animation in the page): a step that does not settle in time is reported as a failure, never
 * passed. Builds made before the settle signals existed use the earlier fixed waits (reported; rebuild for speed).
 *
 * Demo (demo.html): a walk over every step, shared by several pages, with the template's checks (factory/runtime/themes/<template>/check.js step():
 *   the step keeps its number, its screen loads, its targets exist, the narration card is complete, inside the window, off
 *   the next control and points at what it explains, the beacon or the edge marker shows the way), and beside it its
 *   journey (journey(): click, Next, wrong click, scrolling, keys, deep links, menu, settings). Demos built before this template
 *   are not checked: rebuild them. Then studio.html starts without script errors and lists the steps.
 *   --focus walks with focus zoom on.
 *
 * Guide (guide.html, Guide References and composed guides): one walk over every learner step with
 *   - runtime checks: no script error or network request; a new screen shows its recorded state at once (no product
 *     entrance animation replaying); a panel scrolled on the previous screen of the same page does not jump back to
 *     the top when the target would still be in view there; nothing but the cursor over the product on completion;
 *   - the Guide Template's own step checks (factory/runtime/themes/<template>/check.js step(): panel and semantic rendering),
 *   then the template's interaction journey (journey(): keys, drawer, appearance, persistence, task and completion
 *   pages, narrow widths). The whole technical and functional guide suite is this one command.
 * Both: no private value replaced for privacy (private-map.json) is left anywhere in the built file, visible or hidden.
 * Exit code 1 when any target has an issue.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const BROWSER = require('../platform/browser.js');
const { quiet } = require('./settle.js'), M = require('../platform/metrics.js'), MEMO = require('../platform/memo.js'), PRIVACY = require('../content/privacy.js'), CLEAN = require('../content/clean.js');

const argv = process.argv.slice(2), val = k => argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : null;
const dirs = argv.filter((a, i) => !a.startsWith('--') && !['--size', '--jobs'].includes(argv[i - 1])).map(d => path.resolve(d));
const [W, H] = (val('size') || '1512x860').split('x').map(Number);
const FORCE = argv.includes('--force'), FOCUS = argv.includes('--focus'), JOBS = Math.max(1, Math.min(+val('jobs') || 3, dirs.length || 1));
const PAGES = Math.max(1, Math.floor(Math.min(4, Math.floor(require('os').cpus().length / 2)) / JOBS));   // pages that share one demo's steps
const SETTLE_MS = +process.env.CHECK_SETTLE_MS || 8000, START_MS = 30000;   // CHECK_SETTLE_MS: shorter timeout for the check's own fault tests
if (!dirs.length) { console.error('usage: check.js <dir> [<dir> …] [--size WxH] [--focus] [--jobs N]'); process.exit(1); }

// Guide page: panels scrolled on the current screen (capture id → { tag, cls, y, x })
function guidePanels() {
  const out = {}, d = DemoPlayer.frameDoc; if (!d) return out;
  const walk = r => { for (const e of r.querySelectorAll('[data-capture-id]')) { if ((e.scrollTop || e.scrollLeft) && !/^(HTML|BODY)$/.test(e.tagName)) out[e.dataset.captureId] = { tag: e.tagName, cls: e.getAttribute('class'), y: e.scrollTop, x: e.scrollLeft }; }
    for (const e of r.querySelectorAll('*')) if (e.shadowRoot) walk(e.shadowRoot); };
  walk(d); return out;
}
// Guide page, after the step settled: product animations still entering, and panels of the previous screen that
// jumped back to the top although the step's target would be in view at the previous position
function guideIssues(prev) {
  const R = GuideRuntime.active, c = R.cur(), d = DemoPlayer.frameDoc, out = [];
  if (c.kind === 'done') { const n = [...document.querySelectorAll('#gx > *')].filter(e => !e.matches('.g-cursor, .g-ghost')).length; if (n) out.push(n + ' marker(s) drawn over the product on the completion step'); }
  const deep = (r, id) => { const x = r.querySelector('[data-capture-id="' + id + '"]'); if (x) return x; for (const n of r.querySelectorAll('*')) if (n.shadowRoot) { const y = deep(n.shadowRoot, id); if (y) return y; } return null; };
  const t = d && (c.click || (c.focus && c.focus[0])) && deep(d, c.click || c.focus[0]);
  for (const [id, p] of Object.entries(prev || {})) {
    const e = d && deep(d, id); if (!e || e.tagName !== p.tag || e.getAttribute('class') !== p.cls || e.scrollTop || e.scrollLeft || !t) continue;
    e.scrollTop = p.y; e.scrollLeft = p.x; const ok = GUIDE_REACH.visibility(t).ratio > 0.5; e.scrollTop = 0; e.scrollLeft = 0;
    if (ok) out.push('panel ' + id + ' jumped back to the top between screens of the same page');
  }
  return out;
}

// One target: a page helper whose settle() waits for the signal (or the legacy fixed time) and records a timeout
async function openTarget(browser, dir, file, vp, T) {
  const ctx = await browser.newContext({ viewport: vp });
  const p = await ctx.newPage(), url = pathToFileURL(path.join(dir, file)).href;
  p.on('pageerror', e => T.errs.push(e.message));
  await p.addInitScript(() => document.addEventListener('demo:ready', () => { window.__ready = true; }));
  await ctx.route(/^(https?|wss?):/, r => { T.net.add(r.request().url().slice(0, 80)); r.abort(); });
  const t = { p, ctx, url, legacy: false };
  t.settle = async (what, legacyMs) => {
    if (t.legacy) { await p.waitForTimeout(legacyMs); return true; }
    const t0 = Date.now();
    await p.evaluate(() => { window.__quiet = 0; });
    const ok = await p.waitForFunction(quiet, t.decor || null, { polling: 50, timeout: SETTLE_MS }).then(() => true, () => false);
    const ms = Date.now() - t0; T.settleMs += ms; T.settles++; T.slow.push([what, ms]);
    if (!ok) { T.issues.push(what + ': did not settle within ' + SETTLE_MS / 1000 + ' s (settle timeout)'); T.timeouts++; }
    return ok;
  };
  t.load = async (q, kind, fresh) => {
    if (fresh || q.startsWith('#')) await p.goto('about:blank');   // a deep link is read when the page opens
    await p.goto(url + q);
    const ok = await p.waitForFunction(k => window.__ready && (k === 'guide' ? window.GuideRuntime && GuideRuntime.active : window.DemoRuntime && DemoRuntime.active), kind, { timeout: START_MS }).then(() => true, () => false);
    if (!ok) { T.issues.push(file + ' did not start within ' + START_MS / 1000 + ' s'); return false; }
    t.legacy = !(await p.evaluate(k => k !== 'guide' || 'settled' in GuideRuntime.active, kind));
    await t.settle(file + ' start', kind === 'guide' ? 3000 : 2500);   // a timeout is recorded; the check goes on
    return true;
  };
  return t;
}

// a collection (several independent guides on one page) is checked guide by guide
async function checkGuide(browser, dir, T) {
  const set = require('../platform/util.js').pageConstant(fs.readFileSync(path.join(dir, 'guide.html'), 'utf8'), 'GUIDE_SET') || [];
  for (const id of set.length ? set.map(g => g.id) : [null]) { if (id) T.lines.push(id + ':'); const from = T.issues.length; await checkOneGuide(browser, dir, T, id); if (id) for (let k = from; k < T.issues.length; k++) T.issues[k] = id + ': ' + T.issues[k]; }
}
async function checkOneGuide(browser, dir, T, id) {
  const t = await openTarget(browser, dir, 'guide.html', { width: W, height: H }, T), p = t.p;
  if (id) { const load = t.load; t.load = (q, kind) => load(q + (q.includes('#') ? '&' : '#') + 'guide=' + id, kind, true); }
  if (!(await t.load('', 'guide'))) return;
  const theme = await p.evaluate(() => DemoPlayer.theme);
  const tf = path.join(__dirname, 'themes', theme, 'check.js'), TC = fs.existsSync(tf) ? require(tf) : null;
  t.decor = TC && TC.decor;
  const n = await p.evaluate(() => GuideRuntime.active.L.length), stats = {};
  let prev = null, node = null;
  const w0 = Date.now();
  for (let k = 0; k < n; k++) {
    const { nk, i } = await p.evaluate(k => { const R = GuideRuntime.active, i = R.L[k].i; R.go(k); return { nk: DemoPlayer.steps[i].node_key, i }; }, k);
    if (t.legacy) await p.waitForTimeout(150);   // legacy: the new screen is fading in
    else await p.waitForFunction(i => DemoPlayer.index === i, i, { polling: 20, timeout: SETTLE_MS }).catch(() => {});   // shown (a timeout is caught by settle below)
    // the new screen's own entrance animations must already be finished when it is shown
    const entering = nk === node ? [] : await p.evaluate(() => { const d = DemoPlayer.frameDoc; return d ? d.getAnimations().filter(a => a instanceof d.defaultView.CSSAnimation && a.playState === 'running' && isFinite(a.effect.getComputedTiming().endTime)).map(a => a.animationName) : []; });
    const settled = await t.settle('learner step ' + k, 1600);
    const out = settled ? await p.evaluate(guideIssues, nk === node ? null : prev) : [];
    if (entering.length) out.push('product entrance animation replayed on the new screen (' + [...new Set(entering)].slice(0, 2).join(', ') + ')');
    if (settled && TC) { const r = await p.evaluate(TC.step); out.push(...r.issues); for (const [s, v] of Object.entries(r.stats || {})) stats[s] = (stats[s] || 0) + v; }
    if (out.length) T.issues.push('learner step ' + k + ': ' + out.join(' · '));
    prev = await p.evaluate(guidePanels); node = nk;
  }
  T.phases.walk = (T.phases.walk || 0) + Date.now() - w0; T.steps += n;
  T.lines.push('Guide: ' + n + ' learner steps at ' + W + 'x' + H + (TC ? ' · template "' + theme + '" step checks: ' + Object.entries(stats).map(([s, v]) => v + ' ' + s).join(', ') : ' · no template checks for "' + theme + '"'));
  if (TC && TC.journey) {
    const j0 = Date.now(), res = [];
    await p.setViewportSize({ width: 1512, height: 860 });
    if (await t.load('', 'guide')) {
      await TC.journey({ p, ev: (f, a) => p.evaluate(f, a), key: k => p.keyboard.press(k), click: s => p.click(s), settle: t.settle,
        ok: (name, pass, info) => res.push({ name, pass: !!pass, info }), load: q => t.load(q, 'guide') });
    }
    T.phases.journey = Date.now() - j0;
    const bad = res.filter(r => !r.pass);
    T.lines.push('Template journey: ' + (res.length - bad.length) + '/' + res.length + ' passed');
    bad.forEach(r => T.issues.push('journey: ' + r.name + (r.info ? ' (' + r.info + ')' : '')));
  }
  await t.ctx.close();
}

// A demo: several pages walk a share of the steps each while another one runs the journey, in contexts of their own. A busy
// machine can only make something fail, never pass: what failed there counts only when it fails again on a page alone.
async function checkDemo(browser, dir, T) {
  const part = () => ({ issues: [], errs: T.errs, net: T.net, slow: T.slow, settleMs: 0, settles: 0, timeouts: 0 });
  const add = P => { T.settleMs += P.settleMs; T.settles += P.settles; };
  const page = async (P, size) => { const t = await openTarget(browser, dir, 'demo.html', size, P); if (!(await t.load('', 'demo'))) { await t.ctx.close(); return null; } t.decor = decor; return t; };
  let decor = null; const size = { width: W, height: H }, P0 = part(), t0 = await page(P0, size);
  if (!t0) { T.issues.push(...P0.issues); add(P0); return; }
  const TC = require('./themes/' + await t0.p.evaluate(() => DemoPlayer.theme) + '/check.js'), n = await t0.p.evaluate(() => DemoPlayer.steps.length), pages = Math.min(PAGES, n), w0 = Date.now();
  decor = t0.decor = TC.decor;
  const found = Array.from({ length: n }, () => ['not checked']), cards = Array(n).fill(0), all = (a, b) => Array.from({ length: b - a }, (_, k) => a + k);
  // the given steps on one page; every one is reached from the step before it, as in a walk from start to end
  const walk = async (t, P, list) => {
    if (FOCUS) { await t.p.keyboard.press('z'); await t.settle('focus zoom', 0); }
    let here = 0; const visit = async i => { await t.p.evaluate(i => { DemoRuntime.active.goStep(i); }, i); here = i; return t.settle('step ' + (i + 1), 0); };
    for (const i of list) {
      if (i && here !== i - 1) await visit(i - 1);
      const from = P.issues.length, ok = await visit(i), out = P.issues.slice(from);
      if (ok) { const r = await t.p.evaluate(TC.step, i); cards[i] = r.card; if (r.issues.length) out.push('step ' + (i + 1) + ': ' + r.issues.join(' · ')); }
      found[i] = out;
    }
  };
  const journey = async P => {
    const t = await page(P, { width: 1512, height: 860 }), res = []; if (!t) return res;
    await TC.journey({ p: t.p, ev: (f, a) => t.p.evaluate(f, a), key: k => t.p.keyboard.press(k), click: s => t.p.click(s), settle: w => t.settle(w, 0), ok: (name, pass, info) => res.push({ name, pass: !!pass, info }), load: q => t.load(q, 'demo') });
    await t.ctx.close(); return res;
  };
  const edge = k => Math.round(n * k / pages); let PJ = part(), res = null;
  await Promise.allSettled([
    ...all(0, pages).map(async k => { const P = k ? part() : P0, t = k ? await page(P, size) : t0; if (t) { await walk(t, P, all(edge(k), edge(k + 1))); await t.ctx.close(); } add(P); }),
    (async () => { const j0 = Date.now(); res = await journey(PJ); T.phases.journey = Date.now() - j0; })()]);
  const again = found.map((l, i) => l.length ? i : -1).filter(i => i >= 0);
  if (again.length) { const P = part(), t = await page(P, size); if (t) { await walk(t, P, again); await t.ctx.close(); } else T.issues.push(...P.issues); add(P); }
  add(PJ);
  if (!res || PJ.issues.length || res.some(r => !r.pass)) { PJ = part(); res = await journey(PJ); add(PJ); }
  T.phases.walk = Date.now() - w0; T.steps = n;
  T.issues.push(...found.flat(), ...PJ.issues); T.timeouts += T.issues.filter(x => /settle timeout/.test(x)).length;
  T.lines.push('Demo: ' + n + ' steps (' + cards.reduce((a, b) => a + b, 0) + ' narration cards) at ' + W + 'x' + H + (FOCUS ? ', focus zoom' : ''));
  const bad = res.filter(r => !r.pass);
  T.lines.push('Journey: ' + (res.length - bad.length) + '/' + res.length + ' passed');
  bad.forEach(r => T.issues.push('journey: ' + r.name + (r.info ? ' (' + r.info + ')' : '')));
  if (fs.existsSync(path.join(dir, 'studio.html'))) {
    const s = await openTarget(browser, dir, 'studio.html', { width: 1512, height: 900 }, T);
    await s.p.goto(s.url);
    const listed = await s.p.waitForFunction(() => document.querySelectorAll('[data-step-id],.sd-step').length, null, { timeout: START_MS }).then(h => h.jsonValue(), () => 0);
    if (!listed) T.issues.push('studio lists no steps within ' + START_MS / 1000 + ' s');
    T.lines.push('Studio: opens, ' + listed + ' step entries');
    await s.ctx.close();
  } else T.lines.push('Studio: no studio.html');
}

(async () => {
  let launched = null;   // launched on first need: a run whose targets are all reused starts no browser
  const getBrowser = () => launched || (launched = BROWSER.launch());
  const T0 = Date.now(), results = dirs.map(dir => ({ dir, issues: [], lines: [], errs: [], net: new Set(), phases: {}, settleMs: 0, settles: 0, slow: [], timeouts: 0, steps: 0 }));
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < results.length; i = next++) {
      const T = results[i], t0 = Date.now(), GUIDE = !fs.existsSync(path.join(T.dir, 'demo.html')) && fs.existsSync(path.join(T.dir, 'guide.html'));
      const built = ['demo.html', 'studio.html', 'guide.html'].filter(f => fs.existsSync(path.join(T.dir, f))).map(f => [f, MEMO.fileHash(path.join(T.dir, f))]), kept = [...PRIVACY.survivors(T.dir), ...CLEAN.leftovers(T.dir)];
      const sk = built.length ? MEMO.key('check', built, W, H, FOCUS, process.env.CHROME || 'playwright-default') : null, prev = sk && !FORCE && !kept.length && MEMO.get('check', sk);
      if (prev) { T.reused = prev; T.ms = Date.now() - t0; M.count('check.reused'); continue; }
      try {
        if (GUIDE) await checkGuide(await getBrowser(), T.dir, T);
        else if (fs.existsSync(path.join(T.dir, 'demo.html'))) await checkDemo(await getBrowser(), T.dir, T);
        else T.issues.push('no demo.html or guide.html');
      } catch (e) { T.issues.push('check stopped: ' + e.message.split('\n')[0]); }
      T.issues.push(...kept);
      [...new Set(T.errs)].forEach(e => T.issues.push('script error: ' + e));
      if (T.net.size) T.issues.push(T.net.size + ' network request(s) attempted and blocked, e.g. ' + [...T.net][0]);
      T.ms = Date.now() - t0;
      if (sk && !T.issues.length) MEMO.put('check', sk, { at: new Date().toISOString().slice(0, 16).replace('T', ' '), lines: T.lines });
      M.phase('target', T.ms); for (const [k, v] of Object.entries(T.phases)) M.phase(k, v);
      M.count('check.targets'); M.count('check.steps', T.steps); M.count('check.settle-timeouts', T.timeouts); M.count('check.issues', T.issues.length);
    }
  };
  try { await Promise.all(Array.from({ length: JOBS }, worker)); } finally { if (launched) await (await launched).close(); }
  let failed = 0;
  for (const T of results) {
    if (T.reused) { console.log('\n== ' + path.relative(process.cwd(), T.dir) + ' · unchanged since it passed on ' + T.reused.at + ': result reused (--force walks it again)'); T.reused.lines.forEach(l => console.log(l)); continue; }
    const legacy = T.lines.length && !T.settles ? ' · built before the settle signals: fixed waits (rebuild for a faster check)' : '';
    console.log('\n== ' + path.relative(process.cwd(), T.dir) + ' · ' + (T.ms / 1000).toFixed(1) + ' s' + (T.settles ? ' · ' + T.settles + ' settles, ' + (T.settleMs / 1000).toFixed(1) + ' s waiting' : '') + legacy);
    if (T.settles) console.log('Slowest settles: ' + T.slow.sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w, ms]) => w + ' ' + (ms / 1000).toFixed(1) + ' s').join(' · '));
    T.lines.forEach(l => console.log(l));
    if (T.issues.length) { failed++; console.log('Issues (' + T.issues.length + '):'); T.issues.slice(0, 40).forEach(x => console.log('  - ' + x)); if (T.issues.length > 40) console.log('  … ' + (T.issues.length - 40) + ' more'); }
    else console.log('No issues found.');
  }
  console.log('\n' + (failed ? 'Issues in ' + failed + ' of ' + results.length + ' target(s)' : 'All ' + results.length + ' target(s) passed') + ' · ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s wall-clock, ' + JOBS + ' in parallel (technical check only; the visual review is still yours).');
  if (failed) process.exitCode = 1;
})().catch(e => { console.error('ERROR: ' + e.message); process.exit(1); });
