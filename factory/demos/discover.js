'use strict';
// Complete content discovery (personalization): renders captures offline and lists every text a viewer
// can see or reach by scrolling (below the fold or inside scrollable panels), plus data images.
// Text that is hidden (display:none, collapsed, clipped without a scrollbar) is not reachable and is left out.
// Read-only: captures are never modified. Requires Playwright + Chromium (env CHROME), like extract.js.

const fs = require('fs');
const path = require('path');
const os = require('os');
const RENDER = require('../capture/render.js'), MEMO = require('../platform/memo.js'), PATHS = require('../platform/paths.js'), T = require('../content/text.js');


// runs inside a rendered capture
function scan() {
  const VW = innerWidth, VH = innerHeight;
  const de = document.scrollingElement || document.documentElement;
  const pageScrolls = de.scrollHeight > VH + 4 && !/hidden|clip/.test(getComputedStyle(document.body).overflowY + getComputedStyle(de).overflowY);
  const parentOf = el => el.parentElement || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);
  const idOf = el => { for (let e = el; e; e = parentOf(e)) { const v = e.getAttribute && e.getAttribute('data-capture-id'); if (v) return v; } return null; };
  // 'visible' | 'scroll' (reachable by scrolling) | null (not reachable)
  const reach = (el, r) => {
    if (!r || r.width < 1 || r.height < 1) return null;
    for (let e = el; e; e = parentOf(e)) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return null; }
    let state = 'visible';
    for (let e = parentOf(el); e && e !== document.body && e !== document.documentElement; e = parentOf(e)) {
      const cs = getComputedStyle(e);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const b = e.getBoundingClientRect();
      const out = r.bottom <= b.top + 1 || r.top >= b.bottom - 1 || r.right <= b.left + 1 || r.left >= b.right - 1;
      if (!out) continue;
      const scrollable = /auto|scroll/.test(cs.overflowY + cs.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
      if (!scrollable) return null;
      state = 'scroll';
      r = b;   // scrolling brings it into this panel: outer containers only need to show the panel
    }
    const inView = r.bottom > 0 && r.top < VH && r.right > 0 && r.left < VW;
    if (!inView) { if (!pageScrolls || r.left >= VW || r.right <= 0) return state === 'scroll' ? 'scroll' : null; state = 'scroll'; }
    return state;
  };
  const texts = [], images = [];
  const roots = [document];
  for (let i = 0; i < roots.length; i++) {
    const root = roots[i];
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.data.replace(/\s+/g, ' ').trim();
      if (t.length < 2 || !/\p{L}/u.test(t)) continue;
      const el = n.parentElement; if (!el || el.closest('style,script,template,noscript,title')) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      const st = reach(el, rg.getBoundingClientRect());
      if (st) texts.push({ text: t, id: idOf(el), state: st });
    }
    for (const im of root.querySelectorAll('img')) {
      const r = im.getBoundingClientRect(), src = im.getAttribute('src') || '';
      if (r.width < 32 || r.height < 32 || /^data:image\/svg/.test(src)) continue;   // icons and sprites are product UI
      const st = reach(im, r);
      if (st) images.push({ alt: im.getAttribute('alt') || '', id: idOf(im), state: st, w: Math.round(r.width), h: Math.round(r.height) });
    }
  }
  return { texts, images };
}

// runs inside a rendered capture: how much following content lies under sticky or fixed product UI (px²).
// Captures freeze positions the live product computes at run time (e.g. a sticky offset), so removing
// content above such UI can slide the content below under it.
function covered() {
  const parentOf = el => el.parentElement || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);
  const all = []; const walk = root => { for (const e of root.querySelectorAll('*')) { all.push(e); if (e.shadowRoot) walk(e.shadowRoot); } }; walk(document);
  const vis = r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  const bars = all.filter(e => /sticky|fixed/.test(getComputedStyle(e).position)).map(e => ({ e, r: e.getBoundingClientRect() })).filter(b => vis(b.r) && getComputedStyle(b.e).visibility !== 'hidden');
  const inside = (a, b) => { for (let x = a; x; x = parentOf(x)) if (x === b) return true; return false; };
  // content that follows a bar in the page but lies under it (panels, borders, text)
  let area = 0;
  for (const b of bars) for (const e of all) {
    if (inside(e, b.e) || inside(b.e, e)) continue;
    let after = false; try { after = !!(b.e.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING); } catch {}
    if (!after || /sticky|fixed/.test(getComputedStyle(e).position)) continue;
    const r = e.getBoundingClientRect(); if (!vis(r) || getComputedStyle(e).visibility === 'hidden') continue;
    const w = Math.min(r.right, b.r.right) - Math.max(r.left, b.r.left), h = Math.min(r.bottom, b.r.bottom) - Math.max(r.top, b.r.top);
    if (w > 0 && h > 0) area += w * h;
  }
  return Math.round(area);
}

// pairs: [{ node, before, after, viewport }] (HTML strings) → Set of nodes where "after" puts more content under
// sticky or fixed UI than "before" (more than a thin line of text)
async function layoutGuard(pairs) {
  const out = new Set();
  if (!pairs.length) return out;
  const res = await RENDER.render(pairs.flatMap(p => [p.before, p.after].map(html => ({ html, viewport: p.viewport, scans: { covered: [covered] } }))), { tolerant: true });
  pairs.forEach((p, i) => { if ((res[2 * i + 1].covered || 0) - (res[2 * i].covered || 0) > 400) out.add(p.node); });
  return out;
}

// files: [{ node, file, viewport, id? }] (id: what names the content, so an unchanged screen is not read again; capture/render.js) → Map(node → { texts, images }); one cached render per screen (capture/render.js)
async function discover(files, readHtml) {
  const res = await RENDER.render(files.map(f => ({ ...(f.id ? { id: f.id } : {}), html: () => readHtml(f.file), viewport: f.viewport, scans: { scan: [scan] } })), { progress: true });
  return new Map(files.map((f, i) => [f.node, res[i].scan]));
}

// what names a stored screen's content for the render cache: its file, and the reference's baseline map where there is one
function idOf(file) {
  const map = T.baselineMap(path.dirname(path.dirname(path.dirname(file))));
  return 'screen-file:' + (map ? MEMO.key(map, MEMO.fileHash(file)) : MEMO.fileHash(file));
}
// the screens of a reference, as the customer pack asks for them; run once when the reference is made (below), so the first customer demo finds them
// packed (T.readPacked: baseline applied, pictures and fonts served by the renderer); the same form as the customer pack's renders
const packedOf = (f, baseline = true) => { const c = T.readPacked(f, { baseline }); return c.head + c.html; };
const reference = screens => discover(screens.map(s => ({ ...s, id: 'packed:' + idOf(s.file) })), f => packedOf(f));

module.exports = { discover, reference, idOf, packedOf, layoutGuard, scan };

if (require.main === module) {
  const dir = path.resolve(process.argv[process.argv.indexOf('--input') + 1]), read = f => JSON.parse(fs.readFileSync(PATHS.internal(dir, f), 'utf8'));
  const vp = new Map(read('captures-manifest.json').captures.map(c => [c.node_key, c.viewport])), file = n => PATHS.internal(dir, 'previews', n + '.html');
  const nodes = [...new Set(read('flow.json').steps.map(s => s.node_key))].filter(n => fs.existsSync(file(n)));
  reference(nodes.map(n => ({ node: n, file: file(n), viewport: vp.get(n) }))).then(() => console.log('Screens prepared for customer demos: ' + nodes.length), e => { console.error('ERROR: ' + (e && e.message || e)); process.exit(1); });
}
