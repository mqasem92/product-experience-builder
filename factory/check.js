#!/usr/bin/env node
'use strict';
/**
 * Quick technical check of a built demo (read-only; nothing is written). It is not visual acceptance.
 *
 *   node factory/check.js <demo-dir> [--size 1512x860] [--focus]
 *
 * Opens demo.html offline in Chromium and goes through every step:
 *   - the step's screen loads (the capture has content) and no script error occurs;
 *   - no network request is attempted (offline isolation);
 *   - TOOLTIP steps: the tooltip stays inside the window, the highlighted element's top is not covered by other
 *     product UI (e.g. sticky tabs) and is not scrolled out of its panel;
 *   - after the player's automatic scrolling has settled: the step's target and its click targets are in view
 *     (no direction pill, no hidden click cue). A pill while the target is actually painted is reported as a
 *     visibility-model error; otherwise the target could not be revealed (genuinely hidden or unreachable).
 * Then opens studio.html and checks that it starts without script errors and lists the steps.
 * --focus checks with focus zoom on. Exit code 1 when an issue is found.
 *
 * A folder with guide.html (no demo.html) gets the guide runtime checks instead (a subset of the planned
 * check --guide): through every learner step, no script error or network request; a new screen shows its
 * recorded state at once (no product entrance animation replaying); a panel scrolled on the previous screen of the
 * same page does not jump back to the top when the step's target would still be in view there; nothing but the
 * cursor is drawn over the product on the completion step.
 */
const fs = require('fs');
const path = require('path');
const { loadPlaywright } = require('./capture/render.js');

const argv = process.argv.slice(2), dir = path.resolve(argv.find(a => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--size') || '');
const [W, H] = (argv.includes('--size') ? argv[argv.indexOf('--size') + 1] : '1512x860').split('x').map(Number);
const GUIDE = !fs.existsSync(path.join(dir, 'demo.html')) && fs.existsSync(path.join(dir, 'guide.html'));
if (!GUIDE && !fs.existsSync(path.join(dir, 'demo.html'))) { console.error('ERROR: no demo.html in ' + dir); process.exit(1); }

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
async function checkGuide(open, issues) {
  const { p, errs } = await open('guide.html', { width: W, height: H });
  await p.waitForTimeout(3000);
  const n = await p.evaluate(() => GuideRuntime.active.L.length);
  let prev = null, node = null;
  for (let k = 0; k < n; k++) {
    const nk = await p.evaluate(k => { GuideRuntime.active.go(k); return DemoPlayer.steps[GuideRuntime.active.L[k].i].node_key; }, k);
    await p.waitForTimeout(150);   // the new screen is fading in: its own entrance animations must already be finished
    const entering = nk === node ? [] : await p.evaluate(() => { const d = DemoPlayer.frameDoc; return d ? d.getAnimations().filter(a => a instanceof d.defaultView.CSSAnimation && a.playState === 'running' && isFinite(a.effect.getComputedTiming().endTime)).map(a => a.animationName) : []; });
    await p.waitForTimeout(1600);
    const out = await p.evaluate(guideIssues, nk === node ? null : prev);
    if (entering.length) out.push('product entrance animation replayed on the new screen (' + [...new Set(entering)].slice(0, 2).join(', ') + ')');
    if (out.length) issues.push('learner step ' + k + ': ' + out.join(' · '));
    prev = await p.evaluate(guidePanels); node = nk;
  }
  errs.forEach(e => issues.push('guide script error: ' + e));
  console.log('Guide: ' + n + ' learner steps at ' + W + 'x' + H);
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

(async () => {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const issues = [], net = new Set();
  const open = async (file, vp) => {
    const p = await browser.newPage({ viewport: vp }), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/^(https?|wss?):/, r => { net.add(r.request().url().slice(0, 80)); r.abort(); });
    await p.goto('file://' + path.join(dir, file));
    return { p, errs };
  };
  try {
    if (GUIDE) await checkGuide(open, issues);
    else {
      const { p, errs } = await open('demo.html', { width: W, height: H });
      await p.waitForTimeout(2500);
      if (argv.includes('--focus')) await p.evaluate(() => DemoPlayer.setFocus(true, false));
      const n = await p.evaluate(() => DemoPlayer.steps.length);
      let tips = 0;
      for (let i = 0; i < n; i++) {
        await p.evaluate(i => DemoPlayer.go(i), i);
        await p.waitForTimeout(900);   // after the player's own re-position (400 ms)
        await p.waitForFunction(() => !DemoPlayer.revealing, null, { timeout: 3000 }).catch(() => issues.push('step ' + (i + 1) + ': automatic scrolling did not settle'));
        const r = await p.evaluate(() => { const d = DemoPlayer.frameDoc; return { type: DemoPlayer.steps[DemoPlayer.index].appearance, text: d && d.body ? d.body.innerText.trim().length : 0 }; });
        const out = r.text ? [] : ['screen did not load'];
        if (r.type === 'TOOLTIP') { tips++; out.push(...await p.evaluate(tooltipIssues)); }
        if (r.text) out.push(...await p.evaluate(revealIssues));
        if (out.length) issues.push('step ' + (i + 1) + ': ' + out.join(' · '));
      }
      errs.forEach(e => issues.push('demo script error: ' + e));
      console.log('Demo: ' + n + ' steps (' + tips + ' tooltips) at ' + W + 'x' + H + (argv.includes('--focus') ? ', focus zoom' : ''));
      if (fs.existsSync(path.join(dir, 'studio.html'))) {
        const s = await open('studio.html', { width: 1512, height: 900 });
        await s.p.waitForTimeout(5000);
        const listed = await s.p.evaluate(() => document.querySelectorAll('[data-step-id],.sd-step').length);
        s.errs.forEach(e => issues.push('studio script error: ' + e));
        if (!listed) issues.push('studio lists no steps');
        console.log('Studio: opens, ' + listed + ' step entries');
      } else console.log('Studio: no studio.html');
    }
    if (net.size) issues.push(net.size + ' network request(s) attempted and blocked, e.g. ' + [...net][0]);
  } finally { await browser.close(); }
  if (issues.length) { console.log('Issues (' + issues.length + '):'); issues.forEach(x => console.log('  - ' + x)); process.exitCode = 1; }
  else console.log('No issues found (technical check only; the visual review is still yours).');
})().catch(e => { console.error('ERROR: ' + e.message); process.exit(1); });
