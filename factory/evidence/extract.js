#!/usr/bin/env node
'use strict';
const PATHS = require('../platform/paths.js');

/**
 * Product Experience Builder — Reference evidence extractor (M05.1, deterministic)
 *
 * Renders every captured screen of a reference offline (headless Chromium, all network blocked) and
 * inventories what is actually visible: meaningful components (sections, charts, tables), headings,
 * navigation, tabs, buttons, links, inputs and key text/values, each with its stable capture id and
 * position. Derives the recorded screen sequence and, for each screen change, ranked navigation-target
 * candidates from recording evidence (recorded interaction, captured link to the next screen's URL,
 * label of the next screen). The result is the only input the AI author needs; captures are never
 * modified and whole recordings are never sent to the model.
 *
 * Usage:
 *   node factory/evidence/extract.js --input <reference-dir> --output <dir> [--blind]
 *     --force  re-extract even when the evidence is up to date
 *     --blind  exclude source titles, narration and chapters (independent-intelligence test / default
 *              for sources without them). Without it they are added as optional "source context".
 *
 * Output: <dir>/evidence.json (complete), <dir>/evidence.md (compact, for the AI author)
 * Requires Playwright + Chromium locally (env CHROME may point to a Chromium/Chrome binary).
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const RENDER = require('../capture/render.js');
const REACH = require('../capture/reach.js');

const EXTRACTOR_VERSION = '3';   // 2: elements reachable by scrolling are inventoried (reach: scroll), not hidden; 3: partly visible (reach: partial), the content of marked elements
const main = require.main === module;
const args = {};
if (main) for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--blind' || a === '--force' || a === '--content-id') args[a.slice(2)] = true;
  else if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i];
}
const die = m => { console.error('ERROR:', m); process.exit(1); };
if (main && !args.sample && (!args.input || !args.output)) die('usage: extract.js --input <reference-dir> --output <dir> [--blind] | --sample <recording-dir> --out <file>');

const sha = require('../platform/util.js').sha256;
// A capture preview embeds its screen as gzip (const DATA = "<base64>"). The gzip header records the operating system
// that compressed it (macOS 19, Windows 10, Linux 3), so the same screen differs by one byte per platform. Fingerprints
// read that byte as 19, the value in every pinned preview (macOS-made), so existing pins stay valid and the fingerprint is
// the same on every OS. Every other byte, including all content, still counts. (16 base64 chars = the first 12 bytes.)
const GZIP_OS = 19;
const canonicalPreview = t => t.replace(/const DATA = "([A-Za-z0-9+/]{16})/, (m, h) => {
  const b = Buffer.from(h, 'base64');
  if (b[0] !== 0x1f || b[1] !== 0x8b || b[9] === GZIP_OS) return m;
  b[9] = GZIP_OS; return 'const DATA = "' + b.toString('base64');
});
const maskPII = s => String(s).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]');
const urlKey = u => { try { const x = new URL(u); return x.pathname.replace(/\/+$/, '') + x.search; } catch { return null; } };
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// capture ids a screen's steps point at (explanation targets, beacons and the author's marks): always kept in its inventory
function recordedIds(flow, node) {
  const rec = new Set();
  for (const st of flow.steps) if (st.node_key === node) { (st.beacons || []).forEach(b => b.selector?.nv_id && rec.add(String(b.selector.nv_id))); if (st.selector?.nv_id) rec.add(String(st.selector.nv_id)); (st.marks || []).forEach(m => m.id && rec.add(String(m.id))); }
  return [...rec];
}
// the scan's argument: those ids, and the ones the author marked (their content is kept too: AUTHORING-43, GUIDING-62)
const scanArg = (flow, node) => ({ ids: recordedIds(flow, node), marks: [...new Set(flow.steps.filter(st => st.node_key === node).flatMap(st => (st.marks || []).map(m => m.id && String(m.id)).filter(Boolean)))] });

// ---- runs inside each rendered capture: visible semantic inventory ----
// arg: the ids always measured (an array), or { ids, marks }
function inventory(arg) {
  const recordedIds = Array.isArray(arg) ? arg : (arg && arg.ids) || [], marked = new Set((arg && arg.marks) || []);
  const VW = innerWidth, VH = innerHeight;
  const K = __REACH_KIT__;   // factory/capture/reach.js, inlined below (the page has no module access)
  const all = [];
  (function walk(root) {
    for (const el of root.querySelectorAll('*')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); }
  })(document);
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const parentOf = el => el.parentElement || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);
  const topAt = (x, y) => { let e = document.elementFromPoint(x, y); while (e && e.shadowRoot) { const d = e.shadowRoot.elementFromPoint(x, y); if (!d || d === e) break; e = d; } return e; };
  const contains = (a, b) => { for (let e = b; e; e = parentOf(e)) if (e === a) return true; return false; };
  const rectOf = el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
  const shown = el => {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const vx = Math.max(0, Math.min(r.right, VW) - Math.max(r.left, 0)), vy = Math.max(0, Math.min(r.bottom, VH) - Math.max(r.top, 0));
    if (vx * vy < 0.5 * r.width * r.height) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || +cs.opacity < 0.05) return false;
    // not covered (e.g. behind a dialog): a point of the element hits it or a descendant
    const pts = [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5]];
    return pts.some(([fx, fy]) => { const t = topAt(Math.min(VW - 1, Math.max(0, r.left + r.width * fx)), Math.min(VH - 1, Math.max(0, r.top + r.height * fy))); return t && (contains(el, t) || contains(t, el) && t.getBoundingClientRect().width * t.getBoundingClientRect().height < 4 * r.width * r.height); });
  };
  // Not shown, but scrolling its panels brings it into view (the player does this on step entry). Genuinely
  // hidden elements (not rendered, clipped without scrolling, outside any scroll range, under a dialog) are not.
  const reachMemo = new Map();
  const scrollReach = el => { if (!reachMemo.has(el)) { let k = null; try { k = K.reach(el); } catch {} reachMemo.set(el, k === 'scroll'); } return reachMemo.get(el); };
  const avail = el => shown(el) || scrollReach(el);
  let scrollItems = 0;
  const ownText = el => clean([...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(' '));
  const label = el => clean(el.getAttribute('aria-label') || el.innerText || el.textContent || el.getAttribute('title') || el.getAttribute('alt') || el.getAttribute('placeholder') || el.value || '');
  const role = el => el.getAttribute('role') || '';
  const INTERACTIVE_ROLES = /^(button|link|tab|menuitem|option|treeitem|checkbox|radio|switch|combobox|searchbox)$/;
  const isInteractive = el => {
    const t = el.tagName;
    if (t === 'A' && el.hasAttribute('href')) return true;
    if (/^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(t)) return true;
    if (INTERACTIVE_ROLES.test(role(el))) return true;
    if (el.tabIndex >= 0 && t !== 'DIV' && t !== 'SPAN') return true;
    return getComputedStyle(el).cursor === 'pointer' && (!parentOf(el) || getComputedStyle(parentOf(el)).cursor !== 'pointer');
  };
  const regionOf = el => {
    for (let e = parentOf(el); e; e = parentOf(e)) {
      const t = e.tagName, r = role(e);
      if (t === 'DIALOG' || r === 'dialog' || r === 'alertdialog') return 'dialog';
      if (t === 'NAV' || r === 'navigation') return 'nav';
      if (r === 'tablist') return 'tabs';
      if (t === 'HEADER' || r === 'banner') return 'header';
      if (t === 'ASIDE' || r === 'complementary') return 'aside';
      if (t === 'TABLE' || r === 'grid' || r === 'table' || r === 'treegrid') return 'table';
      if (/breadcrumb/i.test(e.getAttribute('aria-label') || '') || /breadcrumb/i.test(e.className && e.className.baseVal === undefined ? e.className : '')) return 'breadcrumb';
    }
    return 'main';
  };
  const selected = el => el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') && el.getAttribute('aria-current') !== 'false' || el.getAttribute('aria-pressed') === 'true' ||
    /(^|[\s_-])(active|selected|is-selected|current)($|[\s_-])/i.test(typeof el.className === 'string' ? el.className : '');
  const sizes = all.filter(e => e.childNodes.length && ownText(e)).map(e => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => a - b);
  const median = sizes[Math.floor(sizes.length / 2)] || 13;
  const isHeading = el => {
    if (/^H[1-6]$/.test(el.tagName) || role(el) === 'heading') return true;
    const t = ownText(el);
    if (!t || t.length > 70 || t.length < 2) return false;
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
    return fs >= median * 1.25 || (fs >= median * 1.05 && +cs.fontWeight >= 600 && !isInteractive(el));
  };
  const items = [], seen = new Set();
  const push = (el, kind, extra = {}) => {
    const id = el.getAttribute('data-capture-id');
    if (!id || seen.has(id + kind)) return;
    seen.add(id + kind);
    const it = { id, kind, label: cut(extra.label ?? label(el), 90), rect: rectOf(el), region: regionOf(el) };
    if (extra.state) it.state = extra.state;
    if (extra.href) it.href = extra.href;
    if (extra.detail) it.detail = extra.detail;
    if (extra.textRect) it.textRect = extra.textRect;
    if (extra.reach) it.reach = extra.reach;
    for (let e = parentOf(el); e; e = parentOf(e)) { const cid = e.getAttribute && e.getAttribute('data-capture-id'); if (cid && isInteractive(e) && (extra.reach ? avail(e) : shown(e))) { it.control = cid; break; } }
    items.push(it);
  };
  const withId = el => { for (let e = el; e; e = parentOf(e)) if (e.getAttribute && e.getAttribute('data-capture-id')) return e; return null; };
  const textRectOf = el => { try { const rg = document.createRange(); rg.selectNodeContents(el); const r = rg.getBoundingClientRect(); return r.width ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null; } catch { return null; } };

  // headings and the section each one titles (largest ancestor that contains no other heading)
  const headings = all.filter(e => withId(e) === e && isHeading(e) && shown(e));
  const hset = new Set(headings);
  for (const h of headings) {
    push(h, 'heading', { textRect: textRectOf(h) });
    let sec = null;
    for (let e = parentOf(h); e && e !== document.body; e = parentOf(e)) {
      const r = e.getBoundingClientRect();
      if (r.width * r.height > 0.6 * VW * VH) break;
      let other = false;
      for (const o of hset) if (o !== h && contains(e, o)) { other = true; break; }
      if (other) break;
      if (e.getAttribute('data-capture-id') && r.width >= 140 && r.height >= 60) sec = e;
    }
    if (sec && shown(sec)) push(sec, 'section', { label: cut(label(h), 70), detail: cut(clean(sec.innerText || '').replace(clean(label(h)), '').trim(), 160) });
  }
  // charts and tables
  for (const e of all) {
    const id = e.getAttribute('data-capture-id'); if (!id) continue;
    const t = e.tagName;
    if ((t === 'svg' || t === 'CANVAS') && !parentOf(e)?.closest?.('svg')) {
      const r = e.getBoundingClientRect();
      if (r.width >= 120 && r.height >= 80 && shown(e)) push(e, 'chart', { label: '', detail: cut(clean(e.textContent || ''), 120) });
    }
    if (t === 'TABLE' || /^(grid|table|treegrid)$/.test(role(e))) {
      if (!shown(e)) continue;
      const heads = [...e.querySelectorAll('th, [role=columnheader]')].map(x => clean(x.innerText || x.textContent)).filter(Boolean).slice(0, 10);
      const rows = e.querySelectorAll('tbody tr, [role=row]').length;
      push(e, 'table', { label: heads.join(' | '), detail: rows + ' rows' });
    }
  }
  // interactive elements (innermost meaningful id per control)
  for (const e of all) {
    if (!isInteractive(e)) continue;
    const el = withId(e); if (!el) continue;
    let reach;
    if (!shown(el)) {
      if (scrollItems >= 60 || !scrollReach(el)) continue;
      // compact: an inner label of a control that is already listed adds nothing (candidates resolve to the control)
      let ctl = false; for (let p = parentOf(el); p && !ctl; p = parentOf(p)) ctl = !!(p.getAttribute && p.getAttribute('data-capture-id') && isInteractive(p) && avail(p));
      if (ctl) continue;
      reach = 'scroll';
    }
    let l = label(el); if (!l && el.tagName === 'INPUT') l = el.getAttribute('placeholder') || el.type;
    if (!l) l = el.querySelector?.('svg title')?.textContent || '';
    const r = role(el), tag = el.tagName;
    const kind = r === 'tab' || regionOf(el) === 'tabs' ? 'tab' : /^(INPUT|SELECT|TEXTAREA)$/.test(tag) || /^(combobox|searchbox|checkbox|radio|switch)$/.test(r) ? 'input' : tag === 'A' || r === 'link' ? 'link' : regionOf(el) === 'nav' ? 'nav' : 'button';
    const href = el.getAttribute('href') || el.closest?.('a[href]')?.getAttribute('href') || '';
    const before = items.length;
    push(el, kind, { label: cut(clean(l), 70), state: selected(el) ? 'selected' : undefined, href: href && !/^(#|javascript:)/i.test(href) ? href : undefined, textRect: textRectOf(el), reach });
    if (reach && items.length > before) scrollItems++;
  }
  // remaining visible text and values (content the story can speak about)
  const taken = new Set(items.map(i => i.id));
  const texts = [];
  for (const e of all) {
    const t = ownText(e); if (!t || t.length < 2) continue;
    const el = withId(e); if (!el || taken.has(el.getAttribute('data-capture-id')) || !shown(el)) continue;
    taken.add(el.getAttribute('data-capture-id'));
    texts.push([el, /^[\s$€£]*[\d][\d.,]*\s*[%KMBkmb]?$/.test(t) ? 'value' : 'text', t]);
  }
  texts.sort((a, b) => { const ra = a[0].getBoundingClientRect(), rb = b[0].getBoundingClientRect(); return Math.round(ra.top / 8) - Math.round(rb.top / 8) || ra.left - rb.left; });
  for (const [el, kind, t] of texts.slice(0, 160)) push(el, kind, { label: cut(t, 90), textRect: textRectOf(el) });

  // recorded click targets and marked elements are always measured, even when they are plain inner elements. Where each is:
  // shown; partly in view (reach 'partial': a large region that starts on screen, or one a panel clips; the player scrolls
  // it in); reachable by scrolling (reach 'scroll'); or 'hidden' (not rendered, covered, outside every scroll range).
  const partly = el => { try {
    const v = K.visibility(el).visible; if (!v || v.r - v.l < 8 || v.b - v.t < 8) return false;
    const t = topAt(Math.min(VW - 1, Math.max(0, (v.l + v.r) / 2)), Math.min(VH - 1, Math.max(0, (v.t + v.b) / 2)));
    return !!t && (contains(el, t) || contains(t, el));
  } catch { return false; } };
  for (const id of recordedIds || []) {
    let el = null;
    if (!items.some(i => i.id === id)) {
      el = all.find(e => e.getAttribute('data-capture-id') === id);
      if (!el) { items.push({ id, kind: 'missing', label: '', rect: { x: 0, y: 0, w: 0, h: 0 }, region: '' }); continue; }
      const vis = shown(el), reach = vis ? undefined : scrollReach(el) ? 'scroll' : partly(el) ? 'partial' : undefined;
      push(el, vis || reach ? (isInteractive(el) ? 'button' : 'element') : 'hidden', { label: cut(label(el), 70), textRect: textRectOf(el), reach });
    }
    // a marked element partly or wholly off screen: its own words and values (the visible-text scan above skips them)
    if (!marked.has(id)) continue;
    const it = items.find(i => i.id === id && i.reach);
    el = el || (it && all.find(e => e.getAttribute('data-capture-id') === id));
    if (it && el && !it.detail) { const t = clean(el.innerText || el.textContent || ''); if (t && t !== it.label.replace(/…$/, '')) it.detail = cut(t, 300); }
  }

  const dialog = all.find(e => (e.tagName === 'DIALOG' || /^(dialog|alertdialog)$/.test(role(e))) && shown(e));
  return {
    title: document.title,
    dialog: dialog ? cut(label(dialog.querySelector('h1,h2,h3,[role=heading]') || dialog), 80) : null,
    items,
  };
}

// the page scan with the shared reach model inlined (its source is part of the render cache key)
const inventoryScan = new Function('return (' + inventory.toString().replace('__REACH_KIT__', '(' + REACH.reachKit.toString() + ')()') + ')')();
// The inventory of a few screens spread over a recording (privacy detection's user-menu rule, content/privacy.js: not all of them, PERF-4).
// Packed screens, one cached render each. → { screens: [{ node_key, viewport, items }] }
async function sample(recDir, n = 6) {
  const I = PATHS.internal(recDir), ST = require('../platform/store.js'), read = f => JSON.parse(fs.readFileSync(path.join(I, f), 'utf8'));
  const flow = read('flow.json'), vp = new Map(read('captures-manifest.json').captures.map(c => [c.node_key, c.viewport]));
  const nodes = [...new Set(flow.steps.map(s => s.node_key))].filter(k => fs.existsSync(path.join(I, 'previews', k + '.html')));
  const pick = nodes.length <= n ? nodes : [...new Set(Array.from({ length: n }, (_, i) => nodes[Math.round(i * (nodes.length - 1) / (n - 1))]))];
  ST.forPreviews(path.join(I, 'previews'));
  const res = await RENDER.render(pick.map(k => ({ html: () => ST.skeletonOf(path.join(I, 'previews', k + '.html')).html, viewport: vp.get(k), scans: { inventory: [inventoryScan, recordedIds(flow, k)] } })));
  return { screens: pick.map((k, i) => ({ node_key: k, viewport: vp.get(k), items: res[i].inventory.items })) };
}
module.exports = { inventory: inventoryScan, recordedIds, scanArg, canonicalPreview, sample };

if (main && args.sample) require('../platform/metrics.js').time('privacy sample render', () => sample(path.resolve(args.sample)))
  .then(ev => fs.writeFileSync(path.resolve(args.out), JSON.stringify(ev)), e => die(e.stack || e.message));
else if (main) (async () => {
  const dir = path.resolve(args.input), out = path.resolve(args.output);
  const internal = PATHS.internal(dir);
  const flow = JSON.parse(fs.readFileSync(path.join(internal, 'flow.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(internal, 'captures-manifest.json'), 'utf8'));
  const caps = new Map(manifest.captures.map(c => [c.node_key, c]));
  const chaptersFile = path.join(dir, 'chapters.json');

  // recorded screen sequence: consecutive steps on the same screen form one run
  const runs = [];
  flow.steps.forEach((s, i) => {
    const last = runs[runs.length - 1];
    if (last && last.node_key === s.node_key) last.steps.push(i); else runs.push({ node_key: s.node_key, steps: [i] });
  });
  const screens = [...new Set(runs.map(r => r.node_key))];

  // optional source context (absent in blind mode)
  let sourceContext = null;
  if (!args.blind) {
    const doc = s => { try { const d = JSON.parse(s.narration?.[0]?.content || '{}'); const t = []; (function w(n) { if (n.text) t.push(n.text); (n.content || []).forEach(w); })(d); return t.join(' '); } catch { return ''; } };
    sourceContext = {
      chapters: fs.existsSync(chaptersFile) ? (c => (Array.isArray(c) ? c : c.chapters || null))(JSON.parse(fs.readFileSync(chaptersFile, 'utf8'))) : null,   // plain list or { chapters: [...] }
      steps: flow.steps.map((s, i) => ({ step: i, node_key: s.node_key, title: s.title, appearance: s.appearance, narration: maskPII(doc(s)) })),
    };
  }

  const recorded = runs.map((r, k) => ({ run: k, node_key: r.node_key, recorded_steps: r.steps.length }));
  // Analyse once: unchanged captures, recorded sequence, mode and extractor → reuse the evidence
  const id = hashes => sha(JSON.stringify({ v: EXTRACTOR_VERSION, blind: !!args.blind, recorded, fileHashes: hashes, ctx: sourceContext })).slice(0, 32);
  // evidence_fingerprint of Reference Demos: the preview files with the gzip OS byte canonical (their pins refer to it)
  // content_fingerprint: the same identity measured on each page with its screen decompressed, so it does not depend on
  // how the screen was compressed (operating system, zlib version, level). Stored with new evidence and used when present.
  // A skeleton screen (packed screen store, factory/platform/store.js) is measured expanded, so the content fingerprint
  // does not depend on the storage form either. One page at a time (F1: a long recording's previews exceed the heap).
  const ST = require('../platform/store.js'); ST.forPreviews(path.join(internal, 'previews'));
  // an archived recording (factory/platform/archive.js) keeps its screens in the packed archive: read them there, read-only,
  // instead of restoring the previews into the workspace
  const arch = (() => {
    const a = path.join(dir, 'ARCHIVED.json');
    if (fs.existsSync(path.join(internal, 'previews')) || !fs.existsSync(a)) return null;
    const root = path.join(require('../platform/paths.js').ROOT, JSON.parse(fs.readFileSync(a, 'utf8')).archive);
    const e = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')).files.find(f => f.stored === 'screens' && f.path.startsWith('_internal/previews/'));
    return e ? ST.open(path.join(root, 'screens', e.store)) : null;
  })();
  const previewPage = node => arch ? arch.file(node, ST.gz(arch.html(node))) : fs.readFileSync(path.join(internal, 'previews', node + '.html'), 'utf8');
  // a screen as stored (a packed skeleton is rendered with its pictures and fonts served from the store: capture/render.js)
  const screenOf = node => { if (arch) return arch.html(node); const f = path.join(internal, 'previews', node + '.html'); ST.forPreviews(path.dirname(f)); return ST.skeletonOf(f).html; };
  const full = d => { const h = zlib.gunzipSync(Buffer.from(d, 'base64')).toString('utf8'); return ST.isSkeleton(h) ? ST.expand(h) : h; };
  const MEMO = require('../platform/memo.js'), fileH = [], contentH = [], pageH = [];
  for (const node of screens) { const p = previewPage(node), h = sha(p); let c = MEMO.get('evidence-content', h);   // a pure function of the file (its parts are named by their content)
    fileH.push(sha(canonicalPreview(p))); pageH.push(h); if (!c) MEMO.put('evidence-content', h, c = sha(p.replace(/const DATA = "([^"]+)"/, (m, d) => 'const DATA = ' + JSON.stringify(full(d))))); contentH.push(c); }
  // --identity <recording> (a sanitized copy, content/privacy.js): the evidence keeps the recording's identity; the copy's content decides whether to extract again
  const origin = args.identity && path.resolve(args.identity, '_internal', 'previews');
  let fingerprint = id(origin ? screens.map(n => sha(canonicalPreview(fs.readFileSync(path.join(origin, n + '.html'), 'utf8')))) : fileH);
  const contentFingerprint = id(contentH);
  // --content-id (Guide References, F1): the evidence is identified by content alone, whatever the screens' storage form
  // (recorded previews or packed skeletons) or compression; the Reference Demo path keeps the file-based identity
  if (args['content-id']) fingerprint = contentFingerprint;
  const prevFile = path.join(out, 'evidence.json');
  if (!args.force && fs.existsSync(prevFile)) {
    try {
      const prev = JSON.parse(fs.readFileSync(prevFile, 'utf8'));
      if ((!origin && prev.evidence_fingerprint === fingerprint) || (prev.content_fingerprint && prev.content_fingerprint === contentFingerprint)) { console.log('Evidence up to date (' + prev.evidence_fingerprint + '); nothing to analyse. Use --force to re-extract.'); return; }
    } catch {}
  }
  // one page load per screen, cached by content (factory/capture/render.js): unchanged screens are not rendered again
  const stats = {};
  const res = await require('../platform/metrics.js').time('evidence render', () => RENDER.render(screens.map(node => ({
    id: 'screen-stored:' + pageH[screens.indexOf(node)], html: () => screenOf(node),
    viewport: caps.get(node)?.viewport, scans: { inventory: [inventoryScan, scanArg(flow, node)] },
  })), { progress: true, stats }));
  const inv = {};
  screens.forEach((node, i) => { inv[node] = res[i].inventory; });
  if (stats.cached) console.log('Screens analysed: ' + stats.rendered + ' rendered, ' + stats.cached + ' unchanged (cached)');

  // screen identity: what distinguishes this screen (used to recognise where a click leads)
  const screenInfo = {};
  for (const node of screens) {
    const cap = caps.get(node), it = inv[node].items;
    const sel = it.filter(i => i.state === 'selected' && i.label).map(i => i.label);
    const heads = it.filter(i => i.kind === 'heading').sort((a, b) => a.rect.y - b.rect.y).slice(0, 4).map(i => i.label);
    const crumbs = it.filter(i => i.region === 'breadcrumb' && i.label).map(i => i.label);
    screenInfo[node] = {
      node_key: node, name: maskPII(cap?.source_name || inv[node].title || ''), url_path: urlKey(cap?.original_url || '') || '',
      viewport: cap?.viewport, dialog: inv[node].dialog, selected: [...new Set(sel)].slice(0, 6), headings: heads, breadcrumb: crumbs.slice(0, 6),
      identity_labels: [...new Set([...(cap?.source_name || '').split('|').map(s => s.trim()), ...sel, ...heads.slice(0, 2), ...crumbs.slice(-1), inv[node].dialog].filter(Boolean).map(norm).filter(s => s.length > 2))],
    };
  }

  // transitions between consecutive recorded screens, with ranked navigation-target candidates
  const transitions = [];
  for (let k = 0; k + 1 < runs.length; k++) {
    const A = runs[k], B = runs[k + 1], itemsA = inv[A.node_key].items;
    const byId = new Map(); itemsA.forEach(i => { if (!byId.has(i.id)) byId.set(i.id, i); });
    const cands = new Map();
    // Candidates resolve to the clickable control that encloses them (a label inside a link → the link)
    const VA = (screenInfo[A.node_key].viewport?.width || 1728) * (screenInfo[A.node_key].viewport?.height || 929);
    // (an open panel can sit inside the control that opened it: an observed click is not moved to a control elsewhere on the screen)
    const observed = !!flow.steps[A.steps[A.steps.length - 1]].interaction;
    const around = (c, r) => c.x <= r.x + r.w / 2 && r.x + r.w / 2 <= c.x + c.w && c.y <= r.y + r.h / 2 && r.y + r.h / 2 <= c.y + c.h;
    const resolve = id => { let i = byId.get(String(id)); const c = i?.control && byId.get(i.control); return c && (!observed || around(c.rect, i.rect)) ? c : i; };
    const add = (id, ev) => {
      const i = resolve(id); if (!i || /^(missing|hidden)$/.test(i.kind)) return;
      if (i.rect.w * i.rect.h > 0.12 * VA) return;          // large panels are explanation areas, not click targets
      const c = cands.get(i.id) || { id: i.id, label: i.label, kind: i.kind, rect: i.rect, evidence: [] };
      if (!c.evidence.includes(ev)) c.evidence.push(ev);
      cands.set(i.id, c);
    };
    // 1. recorded interaction on the last recorded step of screen A: explicit click beacons / click steps,
    //    and the step's anchor (recorders anchor the step on the element that was clicked)
    const lastStep = flow.steps[A.steps[A.steps.length - 1]];
    for (const b of lastStep.beacons || []) if ((b.actions || []).some(a => a.type === 'next' || a.type === 'go-to-step')) add(b.selector?.nv_id, 'recorded-click');
    if (lastStep.selector?.nv_id) add(lastStep.selector.nv_id, lastStep.appearance === 'INVISIBLE' ? 'recorded-click' : 'recorded-anchor');
    // 2. captured link to the next screen's address
    const toKey = urlKey(caps.get(B.node_key)?.original_url || '');
    const fromKey = urlKey(caps.get(A.node_key)?.original_url || '');
    if (toKey && toKey !== fromKey) for (const i of itemsA) if (i.href) { let k2 = null; try { k2 = urlKey(new URL(i.href, caps.get(A.node_key).original_url).href); } catch {} if (k2 && k2 === toKey) add(i.id, 'link-to-next-url'); }
    // 3. control labelled like something that identifies the next screen and not this one
    const labels = new Set(screenInfo[B.node_key].identity_labels.filter(l => !screenInfo[A.node_key].identity_labels.includes(l)));
    const labelHits = itemsA.filter(i => i.label && labels.has(norm(i.label)) && (/^(tab|link|button|nav)$/.test(i.kind) || i.control)).map(i => resolve(i.id).id);
    const uniq = [...new Set(labelHits)];
    if (uniq.length && uniq.length <= 2) uniq.forEach(id => add(id, 'label-of-next-screen'));
    const W = { 'recorded-click': 3, 'link-to-next-url': 3, 'recorded-anchor': 2, 'label-of-next-screen': 2 };
    const score = c => c.evidence.reduce((a, e) => a + W[e], 0);
    const list = [...cands.values()].map(c => ({ ...c, score: score(c), confidence: score(c) >= 3 ? 'high' : 'medium' })).sort((a, b) => b.score - a.score);
    transitions.push({ from: A.node_key, to: B.node_key, from_run: k, to_run: k + 1, same_url: !!toKey && toKey === fromKey, candidates: list, recommended: list[0]?.id || null });
  }

  const evidence = {
    schema_name: 'reference-evidence', schema_version: '1', extractor_version: EXTRACTOR_VERSION,
    reference: path.basename(dir), source_flow_id: flow.id, source_fingerprint: flow.source_fingerprint || null,
    evidence_fingerprint: fingerprint, content_fingerprint: contentFingerprint, mode: args.blind ? 'blind' : 'with-source-context', created_at: new Date().toISOString(),
    recorded_sequence: recorded,
    screens: screens.map(n => ({ ...screenInfo[n], items: inv[n].items.map(i => ({ ...i, label: maskPII(i.label), detail: i.detail ? maskPII(i.detail) : undefined })) })),
    transitions, source_context: sourceContext,
  };
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'evidence.json'), JSON.stringify(evidence, null, 1));

  // compact view for the AI author
  const R = r => r.x + ',' + r.y + ' ' + r.w + 'x' + r.h;
  const md = [];
  md.push('# Evidence — ' + evidence.reference, '', 'Mode: ' + evidence.mode + ' · evidence_fingerprint: `' + fingerprint + '` · ' + screens.length + ' screens · ' + runs.length + ' recorded screen visits', '');
  md.push('Items: `#id kind "label" @x,y wxh [region] (state) → link` — ids are capture ids; only these may be used as targets. Positions are in screen pixels (viewport shown per screen).', 'Items marked `(scroll area)` are off-screen in the captured state but reachable by scrolling their panel or the page; the player scrolls them into view when a step targets them. Items marked `(partly visible)` start on screen and the player scrolls the rest in. Items of kind `hidden` are not reachable on that screen.', '');
  md.push('## Recorded sequence (screen visits in order)', '');
  recorded.forEach(r => md.push('- visit ' + r.run + ': ' + r.node_key + ' — ' + screenInfo[r.node_key].name + (r.recorded_steps > 1 ? ' (recording spent ' + r.recorded_steps + ' steps here)' : '')));
  md.push('', '## Transitions (screen visit → next visit) and navigation-target candidates', '');
  transitions.forEach(t => md.push('- visit ' + t.from_run + ' → ' + t.to_run + (t.same_url ? ' (same address: in-page change)' : '') + ': ' + (t.candidates.length ? t.candidates.map(c => '#' + c.id + ' ' + c.kind + ' "' + c.label + '" [' + c.confidence + ': ' + c.evidence.join('+') + ']').join('; ') : 'no reliable target → use Next')));
  for (const s of evidence.screens) {
    md.push('', '## Screen ' + s.node_key, '', '- Name: ' + s.name, '- Address: ' + (s.url_path || '?') + ' · viewport ' + (s.viewport ? s.viewport.width + 'x' + s.viewport.height : '?'));
    if (s.dialog) md.push('- Open dialog: ' + s.dialog);
    if (s.selected.length) md.push('- Selected: ' + s.selected.join(' · '));
    if (s.breadcrumb.length) md.push('- Breadcrumb: ' + s.breadcrumb.join(' › '));
    md.push('');
    for (const i of s.items) md.push('#' + i.id + ' ' + i.kind + ' "' + i.label + '" @' + R(i.rect) + ' [' + i.region + ']' + (i.state ? ' (' + i.state + ')' : '') + (i.reach === 'scroll' ? ' (scroll area)' : i.reach === 'partial' ? ' (partly visible)' : '') + (i.href ? ' → ' + ((() => { try { return urlKey(new URL(i.href, 'http://x/').href); } catch { return ''; } })() || '') : '') + (i.detail ? ' — ' + i.detail : ''));
  }
  if (sourceContext) {
    md.push('', '## Source context (optional; may be incomplete or absent)', '');
    if (sourceContext.chapters) md.push('Chapters: ' + sourceContext.chapters.map(c => c.title + ' @' + (c.step_id || c.from_step || c.start)).join(' · '), '');
    sourceContext.steps.forEach(s => md.push('- step ' + s.step + ' [' + s.node_key + '] ' + s.appearance + ' "' + s.title + '": ' + s.narration));
  }
  fs.writeFileSync(path.join(out, 'evidence.md'), md.join('\n') + '\n');
  const n = evidence.screens.reduce((a, s) => a + s.items.length, 0);
  console.log(`Evidence: ${path.relative(process.cwd(), out)}/evidence.{json,md} · ${screens.length} screens · ${n} items · ${transitions.length} transitions (${transitions.filter(t => t.candidates.length).length} with a target candidate) · ${evidence.mode} · ${(fs.statSync(path.join(out, 'evidence.md')).size / 1024).toFixed(0)} KB`);
})().catch(e => die(e.stack || e.message));
