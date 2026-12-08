#!/usr/bin/env node
'use strict';
/**
 * Technical browser check of built deliverables (read-only; nothing is written). It is not visual acceptance.
 *
 *   node factory/check.js <dir> [<dir> …] [--size 1512x860] [--focus] [--jobs N] [--force]
 *
 * Incremental (W1 E3): a target whose built files (demo.html and studio.html, or guide.html), size, focus setting, browser
 * and Factory code (engine fingerprint: player, runtime, templates, this check) are unchanged since it passed is reported
 * as reused, not walked again. Only passes are remembered; --force walks every target.
 *
 * One Chromium serves every target; targets run in parallel (--jobs, default up to 3), each in its own browser context.
 * Every wait uses the deliverable's settle signal (player DemoPlayer.busy, guide runtime GuideRuntime.active.settled,
 * plus no running finite animation in the page): a step that does not settle in time is reported as a failure, never
 * passed. Builds made before the settle signals existed use the earlier fixed waits (reported; rebuild for speed).
 *
 * Demo (demo.html), every step:
 *   - the step's screen loads (the capture has content) and no script error occurs; no network request (offline);
 *   - TOOLTIP steps: the tooltip stays inside the window, the highlighted element's top is not covered by other
 *     product UI (e.g. sticky tabs) and is not scrolled out of its panel;
 *   - after automatic scrolling: the step's target and its click targets are in view (no direction pill, no hidden
 *     click cue); a pill while the target is painted is a visibility-model error.
 *   Then studio.html starts without script errors and lists the steps. --focus checks with focus zoom on.
 *
 * Guide (guide.html, Guide References and composed guides): one walk over every learner step with
 *   - runtime checks: no script error or network request; a new screen shows its recorded state at once (no product
 *     entrance animation replaying); a panel scrolled on the previous screen of the same page does not jump back to
 *     the top when the target would still be in view there; nothing but the cursor over the product on completion;
 *   - the Guide Template's own step checks (factory/themes/<template>/check.js step(): panel and semantic rendering),
 *   then the template's interaction journey (journey(): keys, drawer, appearance, persistence, task and completion
 *   pages, narrow widths). The whole technical and functional guide suite is this one command.
 * Exit code 1 when any target has an issue.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadPlaywright } = require('./capture/render.js');
const M = require('./metrics.js'), MEMO = require('./memo.js');

const argv = process.argv.slice(2), val = k => argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : null;
const dirs = argv.filter((a, i) => !a.startsWith('--') && !['--size', '--jobs'].includes(argv[i - 1])).map(d => path.resolve(d));
const [W, H] = (val('size') || '1512x860').split('x').map(Number);
const FORCE = argv.includes('--force'), FOCUS = argv.includes('--focus'), JOBS = Math.max(1, Math.min(+val('jobs') || 3, dirs.length || 1));
const SETTLE_MS = +process.env.CHECK_SETTLE_MS || 8000, START_MS = 30000;   // CHECK_SETTLE_MS: shorter timeout for the check's own fault tests
if (!dirs.length) { console.error('usage: check.js <dir> [<dir> …] [--size WxH] [--focus] [--jobs N]'); process.exit(1); }

// In the page: idle (the deliverable's own signal) and no running finite animation, on three consecutive polls.
// Decorative effects are not waited for: the guide runtime's cursor layer (#gx: glide trail, click ripple, press; the
// cursor's rest is part of GuideRuntime.active.settled) and the selectors a Guide Template declares (check.js decor).
function quiet(decor) {
  const R = window.GuideRuntime && GuideRuntime.active;
  const idle = R ? R.settled : !DemoPlayer.busy, skip = '#gx' + (decor ? ', ' + decor : '');
  const anim = idle && document.getAnimations().some(a => a.playState === 'running' && isFinite(a.effect && a.effect.getComputedTiming().endTime) && !(a.effect.target && a.effect.target.closest && a.effect.target.closest(skip)));
  window.__quiet = idle && !anim ? (window.__quiet || 0) + 1 : 0;
  return window.__quiet >= 3;
}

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

// Runs in the player page for the current TOOLTIP step (same measurements as the player's own placement).
function tooltipIssues() {
  const step = DemoPlayer.steps[DemoPlayer.index], out = [];
  const t = document.querySelector('[data-role="tooltip"]');
  if (t) { const q = t.getBoundingClientRect(), o = Math.max(0, -q.top, -q.left, q.bottom - innerHeight, q.right - innerWidth); if (o > 1) out.push('tooltip ' + Math.round(o) + 'px outside the window'); }
  const d = DemoPlayer.frameDoc, f = d && d.defaultView.frameElement, id = step.selector && step.selector.nv_id;
  const deep = root => { const x = root.querySelector('[data-capture-id="' + id + '"]'); if (x) return x; for (const n of root.querySelectorAll('*')) if (n.shadowRoot) { const y = deep(n.shadowRoot); if (y) return y; } return null; };
  const el = d && id ? deep(d) : null, hl = document.querySelector('[data-role="target-highlight"]');
  if (el && hl && hl.style.display !== 'none') {
    const fr = f.getBoundingClientRect(), s = DemoPlayer.scale, h = hl.getBoundingClientRect(), er = el.getBoundingClientRect();
    const y = (h.top - fr.top) / s + 3, xs = [0.2, 0.5, 0.8].map(k => (h.left - fr.left) / s + k * h.width / s);
    const root = el.getRootNode(), hits = xs.map(x => (root.elementFromPoint ? root : d).elementFromPoint(x, y)).filter(Boolean);
    if (hits.filter(x => !el.contains(x) && !x.contains(el)).length >= 2) out.push('highlight top covered by ' + String(hits.find(x => !el.contains(x)).className || hits[0].tagName).slice(0, 40));
    const top = (h.top - fr.top) / s; if (top - er.top > 4) out.push('target top hidden ' + Math.round(top - er.top) + 'px');
  }
  return out;
}

// Runs in the player page for the current non-modal step, after automatic scrolling has settled.
function revealIssues() {
  const step = DemoPlayer.steps[DemoPlayer.index], out = [], ov = document.getElementById('overlay');
  if (!step || step.appearance === 'MODAL') return out;
  const d = DemoPlayer.frameDoc;
  const deep = (root, id) => { const x = root.querySelector('[data-capture-id="' + id + '"]'); if (x) return x; for (const n of root.querySelectorAll('*')) if (n.shadowRoot) { const y = deep(n.shadowRoot, id); if (y) return y; } return null; };
  const painted = id => { const el = d && id ? deep(d, id) : null; if (!el) return false; const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; let h = d.elementFromPoint(x, y); while (h && h.shadowRoot) { const k = h.shadowRoot.elementFromPoint(x, y); if (!k || k === h) break; h = k; } for (let a = h; a; a = a.parentElement || a.getRootNode().host) if (a === el) return true; return false; };
  if (ov.classList.contains('is-away')) {
    const id = (step.appearance === 'TOOLTIP' && step.selector?.nv_id) || step.beacons?.[0]?.selector?.nv_id;
    out.push(painted(id) ? 'direction pill shown although the target is visible (visibility model)' : 'target out of view after automatic scrolling (direction pill shown)');
  }
  (step.beacons || []).forEach((b, i) => {
    const btn = ov.querySelector('[data-role="beacon-btn-' + i + '"]');
    if (btn && btn.style.display === 'none' && !ov.classList.contains('is-away')) out.push('click target ' + (i + 1) + ' not in view');
  });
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
  t.load = async (q, kind) => {
    await p.goto(url + q);
    const ok = await p.waitForFunction(k => window.__ready && (k !== 'guide' || (window.GuideRuntime && GuideRuntime.active)), kind, { timeout: START_MS }).then(() => true, () => false);
    if (!ok) { T.issues.push(file + ' did not start within ' + START_MS / 1000 + ' s'); return false; }
    t.legacy = !(await p.evaluate(k => k === 'guide' ? 'settled' in GuideRuntime.active : 'busy' in DemoPlayer, kind));
    await t.settle(file + ' start', kind === 'guide' ? 3000 : 2500);   // a timeout is recorded; the check goes on
    return true;
  };
  return t;
}

async function checkGuide(browser, dir, T) {
  const t = await openTarget(browser, dir, 'guide.html', { width: W, height: H }, T), p = t.p;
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
  T.phases.walk = Date.now() - w0; T.steps = n;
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

async function checkDemo(browser, dir, T) {
  const t = await openTarget(browser, dir, 'demo.html', { width: W, height: H }, T), p = t.p;
  if (!(await t.load('', 'demo'))) return;
  if (FOCUS) { await p.evaluate(() => DemoPlayer.setFocus(true, false)); await t.settle('focus zoom', 500); }
  const n = await p.evaluate(() => DemoPlayer.steps.length);
  let tips = 0; const w0 = Date.now();
  for (let i = 0; i < n; i++) {
    await p.evaluate(i => { DemoPlayer.go(i); }, i);
    if (t.legacy) {
      await p.waitForTimeout(900);   // after the player's own re-position (400 ms)
      await p.waitForFunction(() => !DemoPlayer.revealing, null, { timeout: 3000 }).catch(() => T.issues.push('step ' + (i + 1) + ': automatic scrolling did not settle'));
    } else {
      await p.waitForFunction(i => DemoPlayer.index === i, i, { polling: 20, timeout: SETTLE_MS }).catch(() => {});
      if (!(await t.settle('step ' + (i + 1), 0))) continue;
    }
    const r = await p.evaluate(() => { const d = DemoPlayer.frameDoc; return { type: DemoPlayer.steps[DemoPlayer.index].appearance, text: d && d.body ? d.body.innerText.trim().length : 0 }; });
    const out = r.text ? [] : ['screen did not load'];
    if (r.type === 'TOOLTIP') { tips++; out.push(...await p.evaluate(tooltipIssues)); }
    if (r.text) out.push(...await p.evaluate(revealIssues));
    if (out.length) T.issues.push('step ' + (i + 1) + ': ' + out.join(' · '));
  }
  T.phases.walk = Date.now() - w0; T.steps = n;
  T.lines.push('Demo: ' + n + ' steps (' + tips + ' tooltips) at ' + W + 'x' + H + (FOCUS ? ', focus zoom' : ''));
  await t.ctx.close();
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
  const { chromium } = loadPlaywright();
  let launched = null;   // launched on first need: a run whose targets are all reused starts no browser
  const getBrowser = () => launched || (launched = chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}));
  const T0 = Date.now(), results = dirs.map(dir => ({ dir, issues: [], lines: [], errs: [], net: new Set(), phases: {}, settleMs: 0, settles: 0, slow: [], timeouts: 0, steps: 0 }));
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < results.length; i = next++) {
      const T = results[i], t0 = Date.now(), GUIDE = !fs.existsSync(path.join(T.dir, 'demo.html')) && fs.existsSync(path.join(T.dir, 'guide.html'));
      const built = ['demo.html', 'studio.html', 'guide.html'].filter(f => fs.existsSync(path.join(T.dir, f))).map(f => [f, MEMO.fileHash(path.join(T.dir, f))]);
      const sk = built.length ? MEMO.key('check', built, W, H, FOCUS, process.env.CHROME || 'playwright-default') : null, prev = sk && !FORCE && MEMO.get('check', sk);
      if (prev) { T.reused = prev; T.ms = Date.now() - t0; M.count('check.reused'); continue; }
      try {
        if (GUIDE) await checkGuide(await getBrowser(), T.dir, T);
        else if (fs.existsSync(path.join(T.dir, 'demo.html'))) await checkDemo(await getBrowser(), T.dir, T);
        else T.issues.push('no demo.html or guide.html');
      } catch (e) { T.issues.push('check stopped: ' + e.message.split('\n')[0]); }
      T.errs.forEach(e => T.issues.push('script error: ' + e));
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
