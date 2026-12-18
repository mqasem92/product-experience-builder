/* Practice bridge: added by the playbook build to its copy of the practice guide (a collection guide output), never to the
   guide output itself. Inside Practice Mode it tells the playbook where the learner is and when a guide reaches its completion
   page, and opens a learner step when the playbook asks. It reads the guide page's read-only runtime handle
   (GuideRuntime.active: L, S.k, isPage, num, TOTAL, chapterOf, go, settled) and the flow's step ids (DemoPlayer.steps).
   Messages travel by postMessage, so they work whether the page is a file beside the playbook or opened from memory.
   guide → playbook  { peb: 'practice', type: 'step', guide, k, kind, num, total, chapter, chapters, at, settled }
   playbook → guide  { peb: 'practice', type: 'go', guide, at }   (at: a flow step id, or null for the first learner step)
   guide → playbook  { peb: 'practice', type: 'key', guide, key: 'Escape' }   only when the guide page did not use Escape itself
   (nothing it shows closed, its mode and focus unchanged): Escape with nothing open returns to the playbook. */
(function () {
  'use strict';
  if (window.parent === window) return;
  const guide = decodeURIComponent((/(?:^#|&)guide=([^&]*)/.exec(location.hash) || [])[1] || '');
  const post = m => { try { parent.postMessage(Object.assign({ peb: 'practice', guide }, m), '*'); } catch (e) { /* the playbook is gone */ } };
  const R = () => window.GuideRuntime && window.GuideRuntime.active;
  const idOf = (r, k) => { const s = r.L[k]; return s && !r.isPage(s) && window.DemoPlayer && DemoPlayer.steps[s.i] ? DemoPlayer.steps[s.i].id : null; };
  let last = '';
  function tick() {
    const r = R(); if (!r || !r.L || !r.L.length) return;
    const k = r.S.k, c = r.L[k], ch = r.chapterOf(k), n = typeof CHAPTERS !== 'undefined' ? CHAPTERS.length : 0, settled = !!r.settled;
    const key = k + '|' + settled; if (key === last) return; last = key;
    post({ type: 'step', k, kind: c.kind, num: r.num[k] || 0, total: r.TOTAL, chapter: ch, chapters: n, at: idOf(r, k), settled });
  }
  setInterval(tick, 200);
  // Escape: the guide closes its own menus, drawers and dialogs first; only an Escape it did not use returns to the playbook
  const snap = d => { try { return d.querySelectorAll('.open').length + '|' + d.documentElement.className + '|' + !!d.fullscreenElement + '|' + (d.activeElement ? d.activeElement.tagName + '#' + d.activeElement.id : ''); } catch (e) { return ''; } };
  function onKey(e) {
    if (e.key !== 'Escape' || e._pebSeen) return; e._pebSeen = true;
    const d = e.target && e.target.ownerDocument || document, before = snap(document) + '/' + snap(d);
    setTimeout(() => { if (snap(document) + '/' + snap(d) === before) post({ type: 'key', key: 'Escape' }); }, 0);
  }
  addEventListener('keydown', onKey, true);
  if (window.DemoPlayer && typeof DemoPlayer.onFrame === 'function') { const hook = doc => { try { if (doc && !doc._pebEsc) { doc._pebEsc = 1; doc.addEventListener('keydown', onKey, true); } } catch (e) { /* not reachable */ } }; DemoPlayer.onFrame(hook); hook(DemoPlayer.frameDoc); }
  addEventListener('message', e => {
    const d = e.data; if (e.source !== window.parent || !d || d.peb !== 'practice' || d.type !== 'go') return;
    const r = R(); if (!r) return;
    const k = d.at ? r.L.findIndex((s, j) => idOf(r, j) === d.at) : r.L.findIndex(s => !r.isPage(s));
    r.go(Math.max(0, k)); last = '';
  });
})();
