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
 * Implementation Playbook (playbook.html, a folder with neither demo.html nor guide.html): the template's checks
 *   (factory/runtime/themes/playbook/check.js): walk() over every applicable task and step at the window size and at 1280x720,
 *   and over four tasks at 1366x768, 1440x900, 1512x860, 1920x940 and 1024x768 (each view settles on PlaybookRuntime.settled;
 *   track, title, progressive deliverable, example stamp; layout() at the top and scrolled to the bottom: no two regions
 *   intersecting, no element outside its region, the More-below cue exactly when content continues; identical frame
 *   positions; nothing completed by moving), then journey() once at the check window (addressing, keys, back and forward,
 *   task completion and undo, inputs, the required forward path, numbering, optional tasks, persistence and resume, Case
 *   File, not-applicable page, completion, corrupted or unavailable storage; layout() after each interaction and a resize).
 * Both: no private value replaced for privacy (private-map.json) is left anywhere in the built file, visible or hidden.
 * Exit code 1 when any target has an issue.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const BROWSER = require('../platform/browser.js');
const { quiet, arm } = require('./settle.js'), { readBuilt, stepKeys, journeyKey, WINDOW } = require('./built.js'), M = require('../platform/metrics.js'), MEMO = require('../platform/memo.js'), PRIVACY = require('../content/privacy.js'), CLEAN = require('../content/clean.js');

const argv = process.argv.slice(2), val = k => argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : null;
const dirs = argv.filter((a, i) => !a.startsWith('--') && !['--size', '--jobs'].includes(argv[i - 1])).map(d => path.resolve(d));
const [W, H] = (val('size') || WINDOW.width + 'x' + WINDOW.height).split('x').map(Number);
const FORCE = argv.includes('--force'), FOCUS = argv.includes('--focus'), JOBS = Math.max(1, Math.min(+val('jobs') || 3, dirs.length || 1));
const PAGES = +process.env.CHECK_PAGES || Math.max(1, Math.floor(Math.min(4, Math.floor(require('os').cpus().length / 2)) / JOBS));   // pages that share one demo's steps
const SETTLE_MS = +process.env.CHECK_SETTLE_MS || 8000, START_MS = 30000, HEAVY = 20e6;   // CHECK_SETTLE_MS: shorter timeout for the check's own fault tests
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
    const a = await arm(p, START_MS); T.blockedMs += a.ms;   // a busy page answers late: that is not settle time
    if (!a.ok) { T.issues.push(what + ': the page did not answer within ' + START_MS / 1000 + ' s'); T.timeouts++; return false; }
    const t0 = Date.now();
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
    await p.setViewportSize(WINDOW);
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
// Reuse (per step): a step that passed with the same player, settings, window, definition, screen content and neighbours
// (stepKeys, runtime/built.js) is not walked again, and the journey is not run again when what it depends on is unchanged
// (journeyKey). Only passes are stored; the result is the one a full walk gives (--force walks everything).
async function checkDemo(browser, dir, T) {
  const part = () => ({ issues: [], errs: T.errs, net: T.net, slow: T.slow, settleMs: 0, blockedMs: 0, settles: 0, timeouts: 0 });
  const add = P => { T.settleMs += P.settleMs; T.blockedMs += P.blockedMs; T.settles += P.settles; };
  const page = async (P, size) => { const t = await openTarget(browser, dir, 'demo.html', size, P); if (!(await t.load('', 'demo'))) { await t.ctx.close(); return null; } t.decor = decor; return t; };
  let B = null; try { B = readBuilt(fs.readFileSync(path.join(dir, 'demo.html'), 'utf8')); } catch { /* an older build: walked completely */ }
  const view = [W, H, FOCUS], keys = B && stepKeys(B, view), sk = i => MEMO.key('check-step', keys[i - 1] || null, keys[i], keys[i + 1] || null), jk = B && journeyKey(B, view);
  const known = B ? keys.map((_, i) => !FORCE && MEMO.get('check-step', sk(i))) : [], jprev = B && !FORCE && MEMO.get('check-journey', jk);
  let decor = null; const size = { width: W, height: H };
  const n0 = B ? keys.length : 0, todo0 = B ? known.map((k, i) => k ? -1 : i).filter(i => i >= 0) : null;
  let n = n0, TC = null, pages = 0, found, cards, todo = [], res = null, PJ = part(), reusedJourney = false;
  const P0 = part(); let t0 = null;
  if (!B || todo0.length || !jprev) {
    t0 = await page(P0, size);
    if (!t0) { T.issues.push(...P0.issues); add(P0); return; }
    TC = require('./themes/' + await t0.p.evaluate(() => DemoPlayer.theme) + '/check.js'); decor = t0.decor = TC.decor;
    if (!B) n = await t0.p.evaluate(() => DemoPlayer.steps.length);
  }
  const all = (a, b) => Array.from({ length: b - a }, (_, k) => a + k);
  found = Array.from({ length: n }, (_, i) => B && known[i] ? [] : ['not checked']); cards = Array.from({ length: n }, (_, i) => B && known[i] ? known[i].card : 0);
  todo = B ? todo0 : all(0, n); pages = Math.min(HEAVY < fs.statSync(path.join(dir, 'demo.html')).size ? Math.min(PAGES, 2) : PAGES, todo.length);   // large screens: every page decodes and scans them, more pages only block one another (measured: 2 pages 104 s, 4 pages 229 s on 63 screens of 45k elements)
  const w0 = Date.now();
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
    const t = await page(P, WINDOW), res = []; if (!t) return res;
    await TC.journey({ p: t.p, ev: (f, a) => t.p.evaluate(f, a), key: k => t.p.keyboard.press(k), click: s => t.p.click(s), settle: w => t.settle(w, 0), ok: (name, pass, info) => res.push({ name, pass: !!pass, info }), load: q => t.load(q, 'demo') });
    await t.ctx.close(); return res;
  };
  const edge = k => Math.round(todo.length * k / pages), jobs = [];
  for (let k = 0; k < pages; k++) jobs.push((async () => { const P = k ? part() : P0, t = k ? await page(P, size) : t0; if (t) { await walk(t, P, todo.slice(edge(k), edge(k + 1))); await t.ctx.close(); t0 = k ? t0 : null; } add(P); })());
  if (jprev) reusedJourney = true; else jobs.push((async () => { const j0 = Date.now(); res = await journey(PJ); T.phases.journey = Date.now() - j0; })());
  await Promise.allSettled(jobs);
  if (t0) { await t0.ctx.close(); add(P0); }   // opened for the theme only
  const again = found.map((l, i) => l.length ? i : -1).filter(i => i >= 0);
  if (again.length) { const P = part(), t = await page(P, size); if (t) { await walk(t, P, again); await t.ctx.close(); } else T.issues.push(...P.issues); add(P); }
  add(PJ);
  if (!reusedJourney && (!res || PJ.issues.length || res.some(r => !r.pass))) { PJ = part(); res = await journey(PJ); add(PJ); }
  T.phases.walk = Date.now() - w0; T.steps = todo.length;
  T.issues.push(...found.flat(), ...PJ.issues); T.timeouts += T.issues.filter(x => /settle timeout/.test(x)).length;
  T.lines.push('Demo: ' + n + ' steps (' + cards.reduce((a, b) => a + b, 0) + ' narration cards) at ' + W + 'x' + H + (FOCUS ? ', focus zoom' : '') + (B ? ': ' + todo.length + ' walked, ' + (n - todo.length) + ' unchanged since they passed' + (FORCE ? '' : ' (--force walks all)') : ''));
  const bad = reusedJourney ? [] : res.filter(r => !r.pass), total = reusedJourney ? jprev.total : res.length;
  T.lines.push('Journey: ' + (total - bad.length) + '/' + total + ' passed' + (reusedJourney ? ' (unchanged since it passed: not run again)' : ''));
  bad.forEach(r => T.issues.push('journey: ' + r.name + (r.info ? ' (' + r.info + ')' : '')));
  const clean = !T.errs.length && !T.net.size;   // an error somewhere cannot be assigned to a step: nothing is stored then
  if (B && clean) {
    todo.forEach(i => { if (!found[i].length) MEMO.put('check-step', sk(i), { card: cards[i] }); });
    if (!reusedJourney && !bad.length && !PJ.issues.length && res.length) MEMO.put('check-journey', jk, { total: res.length });
  }
  const sf = path.join(dir, 'studio.html');
  if (fs.existsSync(sf)) {
    const key = MEMO.key('check-studio', MEMO.fileHash(sf)), prev = !FORCE && MEMO.get('check-studio', key);
    if (prev) T.lines.push('Studio: opens, ' + prev.listed + ' step entries (unchanged since it passed)');
    else {
      const s = await openTarget(browser, dir, 'studio.html', { width: 1512, height: 900 }, T);
      await s.p.goto(s.url);
      const listed = await s.p.waitForFunction(() => document.querySelectorAll('[data-step-id],.sd-step').length, null, { timeout: START_MS }).then(h => h.jsonValue(), () => 0);
      if (!listed) T.issues.push('studio lists no steps within ' + START_MS / 1000 + ' s'); else if (!T.errs.length) MEMO.put('check-studio', key, { listed });
      T.lines.push('Studio: opens, ' + listed + ' step entries');
      await s.ctx.close();
    }
  } else T.lines.push('Studio: no studio.html');
}

// An Implementation Playbook: the template's walk at two window sizes, then its journey (themes/playbook/check.js)
async function checkPlaybook(browser, dir, T) {
  const TC = require('./themes/playbook/check.js'), url = pathToFileURL(path.join(dir, 'playbook.html')).href, opened = [];
  const open = async (vp, init) => {
    const ctx = await browser.newContext({ viewport: vp || WINDOW }); opened.push(ctx);
    const p = await ctx.newPage();
    p.on('pageerror', e => T.errs.push(e.message));
    await ctx.route(/^(https?|wss?):/, r => { T.net.add(r.request().url().slice(0, 80)); r.abort(); });
    if (init) await p.addInitScript(init);
    const t = { p, ev: (f, a) => p.evaluate(f, a), key: k => p.keyboard.press(k), click: s => p.click(s), close: () => ctx.close() };
    t.settle = async what => {
      const a = await arm(p, START_MS); T.blockedMs += a.ms;
      if (!a.ok) { T.issues.push(what + ': the page did not answer within ' + START_MS / 1000 + ' s'); T.timeouts++; return false; }
      const t0 = Date.now(), ok = await p.waitForFunction(TC.quiet, null, { polling: 50, timeout: SETTLE_MS }).then(() => true, () => false), ms = Date.now() - t0;
      T.settleMs += ms; T.settles++; T.slow.push([what, ms]);
      if (!ok) { T.issues.push(what + ': did not settle within ' + SETTLE_MS / 1000 + ' s (settle timeout)'); T.timeouts++; }
      return ok;
    };
    t.load = async q => {
      await p.goto('about:blank'); await p.goto(url + q);
      if (!(await p.waitForFunction(() => window.PlaybookRuntime, null, { timeout: START_MS }).then(() => true, () => false))) { T.issues.push('playbook.html did not start within ' + START_MS / 1000 + ' s'); return false; }
      return t.settle('open ' + (q || '(no address)'));
    };
    return t;
  };
  try {
    const w0 = Date.now();
    // every view at the check window and at 1280x720; a lighter walk (four tasks) at the other common laptop and desktop sizes
    const sizes = [[W, H, 0], [1280, 720, 0], [1366, 768, 1], [1440, 900, 1], [1512, 860, 1], [1920, 940, 1], [1024, 768, 1]].filter((x, i, a) => a.findIndex(y => y[0] === x[0] && y[1] === x[1]) === i);
    for (const [w, h, light] of sizes) {
      const t = await open({ width: w, height: h });
      if (await t.load('#welcome')) {
        const r = await TC.walk({ ...t, issue: x => T.issues.push(w + 'x' + h + ' ' + x) }, { light: !!light });
        T.steps += r.views; T.lines.push('Playbook ' + w + 'x' + h + ': ' + r.tasks + ' tasks, ' + r.views + ' views · ' + r.below + ' with content below · sheet scrolls in ' + r.sheetScroll + ' · plan scrolls in ' + r.navScroll);
      }
      await t.close();
    }
    T.phases.walk = Date.now() - w0;
    const j0 = Date.now(), res = [], t = await open(WINDOW);
    if (await t.load('#welcome')) await TC.journey({ ...t, load: t.load, open, ok: (name, pass, info) => res.push({ name, pass: !!pass, info }) });
    T.phases.journey = Date.now() - j0;
    const bad = res.filter(r => !r.pass);
    T.lines.push('Template journey: ' + (res.length - bad.length) + '/' + res.length + ' passed');
    bad.forEach(r => T.issues.push('journey: ' + r.name + (r.info ? ' (' + r.info + ')' : '')));
  } finally { for (const c of opened) await c.close().catch(() => {}); }
}

(async () => {
  let launched = null;   // launched on first need: a run whose targets are all reused starts no browser
  const getBrowser = () => launched || (launched = BROWSER.launch());
  const T0 = Date.now(), results = dirs.map(dir => ({ dir, issues: [], lines: [], errs: [], net: new Set(), phases: {}, settleMs: 0, blockedMs: 0, settles: 0, slow: [], timeouts: 0, steps: 0 }));
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < results.length; i = next++) {
      const T = results[i], t0 = Date.now(), GUIDE = !fs.existsSync(path.join(T.dir, 'demo.html')) && fs.existsSync(path.join(T.dir, 'guide.html'));
      const built = ['demo.html', 'studio.html', 'guide.html', 'playbook.html'].filter(f => fs.existsSync(path.join(T.dir, f))).map(f => [f, MEMO.fileHash(path.join(T.dir, f))]), kept = [...PRIVACY.survivors(T.dir), ...CLEAN.leftovers(T.dir)];
      const sk = built.length ? MEMO.key('check', built, W, H, FOCUS, process.env.CHROME || 'playwright-default') : null, prev = sk && !FORCE && !kept.length && MEMO.get('check', sk);
      if (prev) { T.reused = prev; T.ms = Date.now() - t0; M.count('check.reused'); continue; }
      try {
        if (GUIDE) await checkGuide(await getBrowser(), T.dir, T);
        else if (fs.existsSync(path.join(T.dir, 'demo.html'))) await checkDemo(await getBrowser(), T.dir, T);
        else if (fs.existsSync(path.join(T.dir, 'playbook.html'))) await checkPlaybook(await getBrowser(), T.dir, T);
        else T.issues.push('no demo.html, guide.html or playbook.html');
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
    console.log('\n== ' + path.relative(process.cwd(), T.dir) + ' · ' + (T.ms / 1000).toFixed(1) + ' s' + (T.settles ? ' · ' + T.settles + ' settles, ' + (T.settleMs / 1000).toFixed(1) + ' s waiting' + (T.blockedMs > 2000 ? ', ' + (T.blockedMs / 1000).toFixed(1) + ' s pages busy' : '') : '') + legacy);
    if (T.settles) console.log('Slowest settles: ' + T.slow.sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w, ms]) => w + ' ' + (ms / 1000).toFixed(1) + ' s').join(' · '));
    T.lines.forEach(l => console.log(l));
    if (T.issues.length) { failed++; const G = groups(T.issues); console.log('Issues (' + T.issues.length + (G.length < T.issues.length ? ', ' + G.length + ' kinds' : '') + '):'); G.slice(0, 40).forEach(x => console.log('  - ' + x)); if (G.length > 40) console.log('  … ' + (G.length - 40) + ' more kinds'); }
    else console.log('No issues found.');
  }
  console.log('\n' + (failed ? 'Issues in ' + failed + ' of ' + results.length + ' target(s)' : 'All ' + results.length + ' target(s) passed') + ' · ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s wall-clock, ' + JOBS + ' in parallel (technical check only; the visual review is still yours).');
  if (failed) process.exitCode = 1;
})().catch(e => { console.error('ERROR: ' + e.message); process.exit(1); });

// one line per kind of issue: the same message at many views ("1512x860 T01.s1 (top): …") is reported once, with its count and first view
function groups(issues) {
  const by = new Map();
  for (const x of issues) { const m = /^(\d+x\d+ [^:]*?): (.*)$/.exec(x), k = m ? m[2] : x, g = by.get(k); if (g) g.n++; else by.set(k, { n: 1, at: m ? m[1] : '' }); }
  return [...by].map(([k, g]) => g.n > 1 ? k + ' (' + g.n + ' views, first ' + g.at + ')' : (g.at ? g.at + ': ' : '') + k);
}
