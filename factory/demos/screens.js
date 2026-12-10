'use strict';
/**
 * Product Experience Builder: what a Demo author sees (Phase 3). Text inventories alone hide what a screen is about, so each
 * captured screen is rendered once, offline, and gives:
 *   - regions: meaningful areas the heading-based inventory cannot offer (a group of titled cards, an untitled panel, a grid
 *     built from plain elements, a conversation), found from the layout only (no product or vendor rules);
 *   - a picture with every explainable area outlined and numbered with its capture id, the same ids the story uses.
 * Pictures are derived data in the workspace cache (.cache/screens/<recording>/), two visits per sheet; nothing is published.
 *
 *   collect(list, { html, shots })   list: [{ key, viewport, items, clicks }] → Map key → { regions, shot (jpeg buffer) }
 *   addRegions(ev, map)              adds the regions to evidence items (kind section); returns how many
 *   sheets(visits, dir)              visits: [{ title, jpeg }] → the sheet files written
 *   changes(ev)                      per visit: { same, similarity, added, removed } against the visit before it
 */
const fs = require('fs'), path = require('path');
const { launch } = require('../platform/browser.js'), MEMO = require('../platform/memo.js'), NESTING = require('../capture/nesting.js'), REACH = require('../capture/reach.js');

// ---- runs in the rendered capture ----
function scanRegions(items) {
  const VW = innerWidth, VH = innerHeight, VA = VW * VH, all = [], K = __REACH_KIT__;   // capture/reach.js, inlined below
  (function walk(r) { for (const e of r.querySelectorAll('*')) { all.push(e); if (e.shadowRoot) walk(e.shadowRoot); } })(document);
  const up = e => e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null);
  const inside = (a, b) => { for (let e = b; e; e = up(e)) if (e === a) return true; return false; };
  const top = (x, y) => { let e = document.elementFromPoint(x, y); while (e && e.shadowRoot) { const d = e.shadowRoot.elementFromPoint(x, y); if (!d || d === e) break; e = d; } return e; };
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const clip = r => { const x = Math.max(0, r.left), y = Math.max(0, r.top), w = Math.min(VW, r.right) - x, h = Math.min(VH, r.bottom) - y; return { x, y, w, h, a: w > 0 && h > 0 ? w * h : 0 }; };
  const iou = (p, q) => { const w = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), h = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / (p.w * p.h + q.w * q.h - i); };
  const seen = (el, c) => { let n = 0; for (const fx of [0.08, 0.5, 0.92]) for (const fy of [0.08, 0.5, 0.92]) { const t = top(c.x + c.w * fx, c.y + c.h * fy); if (t && inside(el, t)) n++; } return n >= 5; };
  const alpha = s => { const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return 0; const p = m[1].split(',').map(Number); return p.length > 3 ? p[3] : 1; };
  const bgAbove = e => { for (let p = up(e); p; p = up(p)) { const b = getComputedStyle(p).backgroundColor; if (alpha(b) > 0.05) return b; } return ''; };
  const bounded = (e, cs) => {
    if (/^(dialog|alertdialog|tabpanel|grid|table|treegrid|listbox|menu|region|complementary|form|list|log|feed)$/.test(e.getAttribute('role') || '') || /^(ASIDE|SECTION|FORM|TABLE|DIALOG|ARTICLE|FIELDSET)$/.test(e.tagName)) return true;
    if (cs.boxShadow !== 'none') return true;
    if (['Top', 'Right', 'Bottom', 'Left'].filter(s => parseFloat(cs['border' + s + 'Width']) >= 1 && alpha(cs['border' + s + 'Color']) > 0.05).length >= 3) return true;
    if (alpha(cs.backgroundColor) > 0.05 && cs.backgroundColor !== bgAbove(e)) return true;
    return /auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 4;
  };
  // rows or bubbles: several children of the same width stacked above each other (a grid or conversation built from plain elements)
  const stacked = e => { const k = [...e.children].map(c => c.getBoundingClientRect()).filter(r => r.width > 120 && r.height > 14); if (k.length < 4) return false; const w = k.map(r => Math.round(r.width)).sort((a, b) => a - b)[k.length >> 1]; const s = k.filter(r => Math.abs(r.width - w) < 6); return s.length >= 4 && new Set(s.map(r => Math.round(r.top))).size >= 4; };
  const navLike = e => { for (let p = e; p; p = up(p)) { if (/^(NAV|HEADER)$/.test(p.tagName) || /^(navigation|banner|tablist)$/.test(p.getAttribute('role') || '')) return true; } return false; };
  const byId = new Map(); all.forEach(e => { const id = e.getAttribute('data-capture-id'); if (id) byId.set(id, e); });
  const known = items.filter(i => /^(section|chart|table)$/.test(i.kind) && i.reach !== 'scroll'), cards = known.filter(i => i.kind === 'section').map(i => byId.get(i.id)).filter(Boolean);
  const boxes = known.map(i => byId.get(i.id)).filter(Boolean).map(e => clip(e.getBoundingClientRect())).filter(c => c.a);
  const out = [];
  for (const e of all) {
    const id = e.getAttribute('data-capture-id'); if (!id || known.some(i => i.id === id)) continue;
    const c = clip(e.getBoundingClientRect());
    if (c.w < 150 || c.h < 56 || c.a < 0.009 * VA || c.a > 0.62 * VA) continue;
    const cs = getComputedStyle(e); if (cs.visibility !== 'visible' || +cs.opacity < 0.05 || navLike(e)) continue;
    const inCards = cards.filter(x => x !== e && inside(e, x)), n = inCards.filter(x => !inCards.some(y => y !== x && inside(y, x))).length;
    const group = n >= 2 && ![...e.children].some(k => cards.filter(x => x === k || inside(k, x)).length >= inCards.length);
    const b = bounded(e, cs), s = stacked(e);
    if (!group && !b && !s) continue;
    if (!seen(e, c)) continue;
    out.push({ e, id, c, group, n, rank: group ? 3 : s ? 2 : 1, text: clean(e.innerText || '') });
  }
  out.sort((a, b) => b.rank - a.rank || b.c.a - a.c.a);
  const keep = [];
  for (const r of out) {
    if (boxes.some(k => iou(k, r.c) > 0.86) || keep.some(k => iou(k.c, r.c) > 0.82)) continue;
    const pics = r.e.querySelectorAll('img,svg,canvas').length;
    if (r.text.length < 3 && !pics) continue;
    keep.push(r); if (keep.length >= 14) break;
  }
  // the page's content as a whole: the smallest element around (nearly) all content areas, when it is larger than one panel
  const areas = [...known.filter(i => i.kind === 'section').map(i => byId.get(i.id)), ...keep.map(r => r.e)].filter(e => e && !navLike(e)).map(e => ({ e, c: clip(e.getBoundingClientRect()) })).filter(x => x.c.a > .01 * VA);
  const total = areas.reduce((n, x) => n + x.c.a, 0), whole = all.filter(e => e.getAttribute('data-capture-id')).map(e => ({ e, c: clip(e.getBoundingClientRect()) }))
    .filter(x => x.c.a > .4 * VA && /* not the application frame */ x.c.x > 4 && x.c.y > 4 && areas.length >= 3 && areas.filter(y => inside(x.e, y.e)).reduce((n, y) => n + y.c.a, 0) >= .8 * total)
    .sort((a, b) => a.c.a - b.c.a || (inside(a.e, b.e) ? 1 : -1))[0];
  const boxOf = e => { const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
  const overview = whole && seen(whole.e, whole.c) ? [{ id: whole.e.getAttribute('data-capture-id'), label: 'Content of the page', overview: true, rect: boxOf(whole.e) }] : [];
  // rows of tables: one point about one or two entries needs no more than their rows
  const trs = all.filter(e => (e.getAttribute('role') === 'row' || e.tagName === 'TR') && e.getAttribute('data-capture-id') && !e.querySelector('th,[role=columnheader]')).map(e => ({ e, c: clip(e.getBoundingClientRect()), t: clean(e.innerText || '') }));
  const rowOf = x => ({ id: x.e.getAttribute('data-capture-id'), label: x.t.slice(0, 90), row: true, rect: boxOf(x.e) }), shownRows = trs
    .filter(x => x.t.length > 2 && x.c.w >= 200 && x.c.h >= 16 && x.c.h <= 90 && seen(x.e, x.c)).sort((a, b) => a.c.y - b.c.y || a.c.x - b.c.x).slice(0, 40);
  // and the rows that scrolling brings into view (the player scrolls to what a step explains)
  const far = e => { try { return K.reach(e) === 'scroll'; } catch { return false; } };
  const rows = [...shownRows.map(rowOf), ...trs.filter(x => { if (x.t.length <= 2 || shownRows.includes(x)) return false; const b = x.e.getBoundingClientRect(); return b.width >= 200 && b.height >= 16 && b.height <= 90 && far(x.e); }).slice(0, 40).map(x => ({ ...rowOf(x), reach: 'scroll' }))];
  return [...overview, ...rows, ...keep.map(r => { const b = r.e.getBoundingClientRect(), h = r.e.getAttribute('aria-label') || [...r.e.querySelectorAll('h1,h2,h3,h4,[role=heading]')].map(x => clean(x.innerText)).filter(Boolean).slice(0, r.group ? 4 : 1).join(' + ');
    return { id: r.id, label: (h || r.text || 'picture').slice(0, 70), detail: r.text.slice(0, 160), group: r.group ? r.n : undefined, rect: { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) } }; })];
}
const regionScan = new Function('return (' + scanRegions.toString().replace('__REACH_KIT__', () => '(' + REACH.reachKit.toString() + ')()') + ')')();
function drawMarks({ marks, clicks }) {
  const D = document.createElement('div'); D.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none'; const used = [];
  const put = (m, col, text) => {
    const b = document.createElement('div'); b.style.cssText = `position:absolute;left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px;border:2px solid ${col};box-sizing:border-box`; D.append(b);
    let x = Math.max(2, Math.min(innerWidth - 60, m.x)), y = Math.max(2, m.y); while (used.some(u => Math.abs(u[0] - x) < 58 && Math.abs(u[1] - y) < 18)) y += 18; used.push([x, y]);
    const t = document.createElement('div'); t.textContent = text; t.style.cssText = `position:absolute;left:${x}px;top:${y}px;background:${col};color:#fff;font:700 14px/17px sans-serif;padding:0 4px`; D.append(t);
  };
  const cols = ['#0b63ce', '#7a28b8', '#0a7d3c', '#9a5b00']; marks.forEach((m, i) => put(m, cols[i % cols.length], '#' + m.id));
  clicks.forEach(m => put(m, '#d4002a', 'CLICK #' + m.id)); document.body.append(D);
}

async function collect(list, { shots }) {
  const out = new Map(), todo = [];
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const kf = x => MEMO.sha('2' + regionScan.toString() + drawMarks.toString() + JSON.stringify([x.htmlHash, x.items.map(i => i.id + i.kind), x.clicks]));
  for (const x of list) { const k = kf(x), f = path.join(shots, k.slice(0, 20) + '.jpg'), r = MEMO.get('demo-regions', k); if (r && fs.existsSync(f)) out.set(x.key, { regions: r, shot: fs.readFileSync(f) }); else todo.push({ x, k, f }); }
  if (!todo.length) return out;
  const browser = await launch(); let n = 0;
  const one = async ({ x, k, f }) => {
    const vp = x.viewport || { width: 1728, height: 929 }, ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } }), page = await ctx.newPage(), html = x.html();
    await page.route('**/*', r => (r.request().url() === 'http://capture.local/' ? r.fulfill({ status: 200, contentType: 'text/html', body: html }) : r.abort()));
    await page.goto('http://capture.local/', { waitUntil: 'load' }).catch(() => {});
    await page.evaluate(NESTING.unnest).catch(() => {}); await page.waitForTimeout(250);
    await page.evaluate(() => { for (const t of document.querySelectorAll('textarea[value]')) if (!t.value) t.value = t.getAttribute('value'); });   // a recorded multi-line entry
    const regions = await page.evaluate(regionScan, x.items);
    const inView = r => r && r.w > 0 && r.y < vp.height - 10 && r.x < vp.width - 10 && r.y + r.h > 10;
    const marks = [...x.items.filter(i => /^(section|chart|table)$/.test(i.kind) && i.reach !== 'scroll' && i.rect.y >= 0).map(i => ({ id: i.id, ...i.rect })), ...regions.filter(r => !r.overview && !r.row).map(r => ({ id: r.id, ...r.rect }))].filter(m => inView(m) && m.y + m.h > 80);
    await page.evaluate(drawMarks, { marks: marks.filter((m, i) => marks.findIndex(q => q.id === m.id) === i), clicks: x.items.filter((i, n2) => x.clicks.includes(i.id) && x.items.findIndex(q => q.id === i.id) === n2 && inView(i.rect)).map(i => ({ id: i.id, ...i.rect })) });
    const shot = await page.screenshot({ type: 'jpeg', quality: 70 });
    await ctx.close(); fs.writeFileSync(f, shot); MEMO.put('demo-regions', k, regions); out.set(x.key, { regions, shot });
  };
  try { await Promise.all(Array.from({ length: Math.min(4, todo.length) }, async () => { while (n < todo.length) await one(todo[n++]); })); } finally { await browser.close(); }
  return out;
}
function addRegions(ev, map) {
  let n = 0;
  // brief data, not evidence: replaced when the layout analysis changes (the story may still name an element it already used)
  for (const s of ev.screens) for (const r of (map.get(s.node_key) || { regions: [] }).regions) if (r.row ? !s.items.some(i => i.id === r.id) : !s.items.some(i => i.id === r.id && i.kind !== 'missing' && i.kind !== 'hidden' && i.kind === 'section')) { s.items = s.items.filter(i => i.id !== r.id || !/^(missing|hidden)$/.test(i.kind)); s.items.unshift({ id: r.id, kind: r.row ? 'row' : 'section', label: r.label, rect: r.rect, region: 'main', detail: r.detail, ...(r.reach ? { reach: r.reach } : {}), source: r.row ? 'row' : r.overview ? 'overview' : r.group ? 'group' : 'layout' }); n++; }
  return n;
}
async function sheets(visits, dir, { per = 2, width = 1480, prefix = 'screens' } = {}) {
  fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (f.startsWith(prefix + '-')) fs.unlinkSync(path.join(dir, f));
  const browser = await launch(), page = await browser.newPage({ viewport: { width, height: 800 } }), out = [], esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  try { for (let i = 0; i < visits.length; i += per) {
    const part = visits.slice(i, i + per);
    await page.setContent('<body style="margin:0;background:#222">' + part.map(v => '<div style="background:#ffe066;font:700 20px/28px sans-serif;padding:0 8px">' + esc(v.title) + '</div><img style="width:100%;display:block" src="data:image/jpeg;base64,' + v.jpeg.toString('base64') + '">').join('') + '</body>');
    await page.evaluate(() => Promise.all([...document.images].map(x => x.decode().catch(() => {}))));
    const f = path.join(dir, prefix + '-' + String(i / per + 1).padStart(2, '0') + '.jpg'); await page.screenshot({ path: f, fullPage: true, type: 'jpeg', quality: 72 }); out.push(f);
  } } finally { await browser.close(); }
  return out;
}
function changes(ev) {
  const on = v => ev.screens.find(s => s.node_key === ev.recorded_sequence[v].node_key), L = s => new Set(s.items.filter(i => i.reach !== 'scroll' && i.label && !/^(section|row)$/.test(i.kind)).map(i => i.label));
  return ev.recorded_sequence.map((_, v) => { if (!v) return null; const a = L(on(v - 1)), b = L(on(v)), added = [...b].filter(x => !a.has(x)), removed = [...a].filter(x => !b.has(x)); const common = b.size - added.length, sim = common / (a.size + added.length || 1);
    return { similarity: sim, same: sim >= 0.995, added, removed, url: on(v - 1).url_path === on(v).url_path }; });
}
// Facts about how screens relate, from their layout alone (no product or vendor rules); the author decides what they mean.
//   alike      earlier visits (not the one just before in an unchanged view) whose content is laid out the same way
//   sections   the tabs of this page when they differ from the last page that had tabs: usually another kind of page or record
function relations(ev) {
  const on = v => ev.screens.find(s => s.node_key === ev.recorded_sequence[v].node_key), memo = new Map();
  const form = s => { if (!memo.has(s)) memo.set(s, new Set(s.items.filter(i => i.region === 'main' && i.reach !== 'scroll' && i.source !== 'row' && i.rect && /^(section|chart|table)$/.test(i.kind) && i.rect.w * i.rect.h > 15000).map(i => [i.kind, ...[i.rect.x, i.rect.y, i.rect.w, i.rect.h].map(n => Math.round(n / 40))].join()))); return memo.get(s); };
  const tabs = s => [...new Set(s.items.filter(i => i.kind === 'tab' && i.region === 'tabs' && i.label && i.reach !== 'scroll').map(i => i.label))];
  let last = null;
  return ev.recorded_sequence.map((_, v) => {
    const s = on(v), A = form(s), alike = [];
    for (let u = 0; u < v; u++) { const B = form(on(u)); if (A.size < 2 || B.size < 2) continue; const n = [...A].filter(x => B.has(x)).length; if (n / (A.size + B.size - n) >= .5) alike.push(u); }
    const t = tabs(s), other = t.length >= 2 && (!last || t.filter(x => last.includes(x)).length / Math.min(t.length, last.length) < .6); const sections = other ? t : null;
    if (t.length >= 2) last = t;
    return { alike, sections };
  });
}
module.exports = { collect, addRegions, sheets, changes, relations };
