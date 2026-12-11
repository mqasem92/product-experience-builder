'use strict';
/**
 * In the page: idle (the deliverable's own settle signal) and no running finite animation, on three consecutive polls.
 * arm(p, ms) starts a wait with its own bounded reset (a busy page answers late; that is not settle time).
 * Used by the technical check (check.js) and the review pictures (demos/review.js): page.waitForFunction(quiet, decor).
 * Decorative effects are not waited for: the guide runtime's cursor layer (#gx: glide trail, click ripple, press; the
 * cursor's rest is part of GuideRuntime.active.settled) and the selectors the caller declares (decor).
 */
function quiet(decor) {
  const R = window.GuideRuntime && GuideRuntime.active;
  const M = window.DemoRuntime && DemoRuntime.active, idle = R ? R.settled : M ? M.settled : !DemoPlayer.busy, skip = '#gx' + (decor ? ', ' + decor : '');
  const anim = idle && document.getAnimations().some(a => a.playState === 'running' && isFinite(a.effect && a.effect.getComputedTiming().endTime) && !(a.effect.target && a.effect.target.closest && a.effect.target.closest(skip)));
  window.__quiet = idle && !anim ? (window.__quiet || 0) + 1 : 0;
  return window.__quiet >= 3;
}
/**
 * Starts a settle wait: resets the page's quiet count, with a wait of its own. A page busy with something else (decoding and
 * scanning a large screen, preloading the next one) answers late; that time is not part of the settle wait, and a page that
 * does not answer within `ms` is reported (false) instead of blocking the caller without end. Resolves { ok, ms: time spent }.
 */
async function arm(p, ms) {
  const t0 = Date.now(); let timer;
  const ok = await Promise.race([p.evaluate(() => { window.__quiet = 0; }).then(() => true, () => false), new Promise(r => { timer = setTimeout(() => r(false), ms); })]);
  clearTimeout(timer); return { ok, ms: Date.now() - t0 };
}
module.exports = { quiet, arm };
