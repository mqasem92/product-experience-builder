'use strict';
/**
 * In the page: idle (the deliverable's own settle signal) and no running finite animation, on three consecutive polls.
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
module.exports = { quiet };
