#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder: review pictures of a built Presales Demo (Phase 3). Shows the demo as the audience sees it and
 * writes, into the workspace cache, sheets of two steps each plus steps.md (title, narration, explained area, click, and the
 * areas a highlight can use) for one focused quality review (factory/standards/demos/REVIEW.md). Derived data: nothing is
 * written into the demo.
 *
 *   node factory/demos/review.js --input <demo folder>
 *
 * A Presales Demo made from an approved reference is reviewed only where it differs (_internal/customer/changes.json, written by
 * its build): steps.md marks every step, and unchanged ones get no picture sheet.
 *
 * Several pages work in parallel, one chapter each. A step whose picture cannot have changed is not pictured again: its key
 * (stepKeys) covers everything the page draws for it, read from the built demo.html itself.
 */
const fs = require('fs'), os = require('os'), path = require('path');
const PATHS = require('../platform/paths.js'), MEMO = require('../platform/memo.js'), { launch } = require('../platform/browser.js'), { readJSON } = require('../platform/util.js'), C = require('../evidence/lookup.js'), SC = require('./screens.js'), { quiet, arm } = require('../runtime/settle.js'), { readBuilt, titled, stepKeys } = require('../runtime/built.js');
const VIEW = require('../runtime/built.js').WINDOW;   // the browser check's window: the same steps are "in view" for both

// The areas of a screen that a step may highlight, largest first (the generator accepts each of them)
function areas(sc, max = 9) {
  if (!sc) return [];
  const vp = sc.viewport || { width: 1728, height: 929 }, cut = (a, n, m) => Math.max(0, Math.min(a + n, m) - Math.max(a, 0)), seen = new Set();
  const all = sc.items.filter(i => /^(section|chart|table|row)$/.test(i.kind) && i.rect && i.reach !== 'scroll' && C.itemOn(sc, i.id) && !seen.has(i.id) && seen.add(i.id))
    .map(i => ({ id: i.id, kind: i.source === 'overview' ? 'page' : i.kind, label: String(i.label || '').replace(/\s+/g, ' ').slice(0, 32), pct: Math.round(100 * cut(i.rect.x, i.rect.w, vp.width) * cut(i.rect.y, i.rect.h, vp.height) / (vp.width * vp.height)) })).filter((i, n, l) => i.pct >= (i.kind === 'row' ? 1 : 2) && l.findIndex(q => q.label === i.label && q.pct === i.pct) === n);
  const big = all.filter(i => i.kind !== 'row').sort((a, b) => b.pct - a.pct), rows = all.filter(i => i.kind === 'row');
  return [...big.slice(0, max - Math.min(3, rows.length)), ...rows.slice(0, 3)];
}

// What the author marked, mark by mark: where it is on its screen and how the steps use it (REVIEW-11; the same
// classification as the build check, evidence/lookup.js markUse). Contextual use, substitution or omission is the reviewer's call.
const USE = { direct: 'highlighted', region: 'highlighted through its own area', click: 'its click is shown', screen: 'the screen is shown' };
const PLACE = { partial: 'partly visible', scroll: 'reachable by scrolling', hidden: 'not reachable here' };
function markReport(intent, steps, ev) {
  const scr = n => ev && ev.screens.find(x => x.node_key === n), lit = n => steps.filter(s => s.node_key === n && s.appearance === 'TOOLTIP' && s.selector).flatMap(s => [s.selector.nv_id, ...(s.selector.with || [])]);
  const order = [...new Set(steps.map(s => s.node_key))];
  return (intent || []).map(a => {
    const on = steps.map((s, k) => (s.node_key === a.node_key ? k : -1)).filter(k => k >= 0), sc = scr(a.node_key), items = (sc && sc.items) || [];
    const clicks = on.flatMap(k => (steps[k].beacons || []).map(b => b.selector && b.selector.nv_id)), later = [];
    for (let w = order.indexOf(a.node_key) + 1; w > 0 && order[w] && scr(order[w])?.url_path === sc?.url_path; w++) later.push({ screen: scr(order[w]), ids: lit(order[w]) });
    const lines = (a.marks || []).map(m => { const r = C.markReach(m.id && items.find(i => i.id === String(m.id))), u = on.length ? C.markUse(m, lit(a.node_key), clicks, sc, later) : null;
      return '  - ' + C.markText(m) + (PLACE[r] ? ' [' + PLACE[r] + ']' : '') + ': ' + (u ? USE[u] : !on.length ? 'NOT SHOWN (the screen is left out)' : r === 'hidden' ? 'not highlighted (not reachable on this screen)' : 'NOT HIGHLIGHTED: contextual use, substitution or omission?'); });
    return '- ' + (on.length ? 'Step ' + on.map(k => k + 1).join(', ') : 'Not shown') + (a.intent ? ' → ' + a.intent : '') + '\n' + lines.join('\n');
  }).join('\n');
}

// What the review of a Presales Demo looks at: per step { change: unchanged | personalized | adapted, why }, or null for a Reference Demo.
// A step whose saved edits differ from the build (flow.json) is adapted, whatever the build said.
function scope(steps, changes, flow) {
  if (!changes || !Array.isArray(changes.steps)) return null;
  const by = new Map(changes.steps.map(c => [c.id, c])), was = new Map(((flow && flow.steps) || []).map(s => [s.id, s]));
  const shape = s => JSON.stringify([s.title, C.stepParas(s), s.appearance, s.node_key, s.selector && [s.selector.nv_id, s.selector.with || []], (s.beacons || []).map(b => b.selector && b.selector.nv_id)]);
  return steps.map(s => { const c = by.get(s.id), w = was.get(s.id); return !c || !w || shape(s) !== shape(w) ? { change: 'adapted', why: ['edited'] } : { change: c.change, why: c.why || [] }; });
}

async function main() {
  const i = process.argv.indexOf('--input'); if (i < 0) { console.error('ERROR: usage: review.js --input <demo folder>'); process.exit(1); }
  const dir = path.resolve(process.argv[i + 1]), built = readBuilt(fs.readFileSync(path.join(dir, 'demo.html'), 'utf8')), steps = built.FLOW.steps, ev = readJSON(PATHS.internal(dir, 'intelligence', 'evidence.json'));
  const starts = new Map(built.CHAPTERS.map(c => [c.start, c.title])), typed = new Map(built.DEMO_DATA.inputs.map(t => [t.to, t.text])), screen = s => ev && ev.screens.find(x => x.node_key === s.node_key);
  const lab = (s, sel) => { const id = sel && sel.nv_id, sc = screen(s), it = sc && id && C.itemOn(sc, id); return id ? '#' + id + (it ? ' ' + it.kind + ' "' + it.label + '"' : '') + (sel.with ? ' with ' + sel.with.map(w => { const q = sc && C.itemOn(sc, w); return '#' + w + (q ? ' "' + String(q.label).slice(0, 40) + '"' : ''); }).join(', ') : '') : '—'; };
  const kind = PATHS.kindOf(dir), own = kind && kind.stage === 'outputs', sc = own ? scope(steps, readJSON(PATHS.internal(dir, 'customer', 'changes.json')), readJSON(PATHS.internal(dir, 'flow.json'))) : null;
  const look = k => !sc || sc[k].change !== 'unchanged';
  const out = PATHS.cache('review', own && kind.owner ? kind.owner + '--' + path.basename(dir) : path.basename(dir)), kept = path.join(out, 'shots'); fs.mkdirSync(kept, { recursive: true });

  // unchanged steps come from the cache; the others are pictured, a chapter at a time
  const keys = stepKeys(built, VIEW), file = k => path.join(kept, keys[k].slice(0, 20) + '.jpg'), memo = steps.map((_, k) => look(k) && fs.existsSync(file(k)) ? MEMO.get('review-step', keys[k]) || {} : {}), marks = steps.map((_, k) => !look(k) ? 'not pictured' : memo[k].mark), unseen = steps.map((_, k) => memo[k].unseen || []);
  const todo = steps.map((_, k) => k).filter(k => marks[k] === undefined), parts = [];
  for (const k of todo) { const c = [...starts.keys()].filter(x => x <= k).length, last = parts[parts.length - 1]; if (last && last.c === c) last.list.push(k); else parts.push({ c, list: [k] }); }
  if (todo.length) {
    const browser = await launch(), url = require('url').pathToFileURL(path.join(dir, 'demo.html')).href;
    parts.sort((a, b) => b.list.length - a.list.length);   // longest first: the pages finish together
    const one = async ({ list }) => {
      const ctx = await browser.newContext({ viewport: VIEW }), p = await ctx.newPage(); let still = true;
      const settled = async () => { if (!(await arm(p, 60000)).ok || !(await p.waitForFunction(quiet, '#dx-fx', { polling: 50, timeout: 20000 }).then(() => true, () => false))) still = false; };
      await p.goto(url); await p.waitForFunction(() => window.DemoRuntime && DemoRuntime.active, null, { timeout: 30000 }); await settled();
      for (const k of list) {
        still = true; await p.evaluate(k => { DemoRuntime.active.goStep(k); }, k); await settled();
        // The chapter title leaves by itself after some seconds, so its state is set, not timed: shown where the player announces the
        // chapter (unless the next click lies under it: there the player takes it away first), gone on every other step
        const title = titled(steps, built.CHAPTERS, k) ? (built.CHAPTERS.filter(c => c.start <= k).pop() || {}).title : null;
        const ribbon = () => p.evaluate(title => {
          const r = document.getElementById('dx-ribbon'), h = r && r.querySelector('h3'), page = document.getElementById('dx-page').classList.contains('in'), b = document.getElementById('dx-beacon');
          const low = b.classList.contains('in') && b.getBoundingClientRect().top > innerHeight - 130, want = title && h && h.textContent === title && !page && !low ? 'in' : 'out';
          if (!r || r.classList.contains('in') === (want === 'in')) return false;
          r.className = want; return true;
        }, title);
        let shot; for (let n = 0; n < 3; n++) { if (await ribbon()) await settled(); await p.waitForTimeout(150); shot = await p.screenshot({ type: 'jpeg', quality: 70 }); if (!(await ribbon())) break; }
        const mark = steps[k].appearance !== 'TOOLTIP' ? 'no highlight needed' : await p.evaluate(() => { const l = [...document.querySelectorAll('#dx-focus.in, .dx-focus.in')].map(e => e.getBoundingClientRect()); return l.length ? 'drawn: ' + l.map(r => Math.round(100 * r.width * r.height / (innerWidth * innerHeight)) + '%').join(' + ') + ' of the screen' : 'NO HIGHLIGHT DRAWN'; });
        // every explained element of the step in view, by the player's own test (the technical check's: "explained but not in view"), here at the window of the pictures
        unseen[k] = await p.evaluate(() => { const R = DemoRuntime.active, x = R.said; return x ? [x.on, ...(x.also || [])].filter(id => id && !R.visible(id)) : []; });
        fs.writeFileSync(file(k), shot); marks[k] = mark + (still ? '' : ' · DID NOT SETTLE');
        if (still && mark !== 'NO HIGHLIGHT DRAWN') MEMO.put('review-step', keys[k], { mark, unseen: unseen[k] });   // a possible accident is never kept
      }
      await ctx.close();
    };
    const jobs = Math.max(1, Math.min(parts.length, +process.env.FACTORY_RENDER_JOBS || Math.min(6, Math.floor(os.cpus().length / 2) || 1))); let next = 0;
    try { await Promise.all(Array.from({ length: jobs }, async () => { while (next < parts.length) await one(parts[next++]); })); } finally { await browser.close(); }
  }
  const current = new Set(keys.map((_, k) => path.basename(file(k))).filter((_, k) => look(k))); for (const f of fs.readdirSync(kept)) if (!current.has(f)) fs.rmSync(path.join(kept, f), { force: true });

  const shown = new Map(); steps.forEach((s, k) => { if (s.appearance === 'TOOLTIP') shown.set(s.node_key, [...(shown.get(s.node_key) || []), k + 1]); });
  const usable = [...shown].map(([n, l]) => [l, areas(ev && ev.screens.find(x => x.node_key === n))]).filter(([, a]) => a.length);
  fs.writeFileSync(path.join(out, 'steps.md'), (sc ? 'Only what differs from the approved reference is reviewed: **adapted** steps in full, **personalized** ones for whether the words and the highlight still fit the new data. Unchanged steps are listed for the story only.\n' : '') + steps.map((s, k) => (starts.has(k) ? '\n## ' + starts.get(k) + '\n\n' : '') + '- **' + (k + 1) + '. ' + s.title + '** (' + s.appearance + ')' + (sc ? ' [' + sc[k].change + (sc[k].why.length ? ': ' + sc[k].why.join(', ') : '') + ']' : '') + ': ' + C.stepParas(s).join(' / ') + '\n  explains ' + lab(s, s.selector) + ' · ' + marks[k] + (unseen[k].length ? ' · NOT IN VIEW: ' + unseen[k].map(id => '#' + id).join(', ') + ' (explained, but not in view at ' + VIEW.width + 'x' + VIEW.height + ')' : '') + ' · click ' + lab(s, ((s.beacons || [])[0] || {}).selector) + (typed.has(s.node_key) ? ' · played live: types "' + typed.get(s.node_key) + '" first (the picture shows the empty field)' : '')).join('\n') + '\n'
    + (usable.length ? '\n## Areas a highlight can use\n\nBy the steps that show the screen; the share is of the recorded screen. Any other element of the evidence works too.\n\n' + usable.map(([l, a]) => '- ' + (l.length > 1 ? 'Steps ' : 'Step ') + l.join(', ') + ': ' + a.map(x => '#' + x.id + ' ' + x.kind + (x.label ? ' "' + x.label + '"' : '') + ' ' + x.pct + '%').join(' · ')).join('\n') + '\n' : ''));
  const know = readJSON(PATHS.internal(dir, 'intelligence', own ? 'customer-knowledge.json' : 'reference-knowledge.json'));
  if (know && (know.author_intent || []).length) fs.appendFileSync(path.join(out, 'steps.md'), '\n## What the recording\'s author marked\n\nEach mark: where it is and how the steps use it. Judge every one that is not highlighted (REVIEW-11).\n\n' + markReport(know.author_intent, steps, ev) + '\n');
  // the sheets are made again only when a picture or a title changed (or a sheet is missing)
  const list = steps.map((s, k) => ({ k, s })).filter(x => look(x.k)).map(({ s, k }) => ({ k, title: 'STEP ' + (k + 1) + ' · ' + s.title + (s.appearance === 'INVISIBLE' ? ' (silent)' : '') })), sheetKey = MEMO.sha(JSON.stringify(list.map(x => [x.title, keys[x.k]]))), stamp = path.join(out, 'steps.sheets');
  const have = Array.from({ length: Math.ceil(list.length / 2) }, (_, n) => path.join(out, 'steps-' + String(n + 1).padStart(2, '0') + '.jpg')), same = fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === sheetKey && have.every(f => fs.existsSync(f)) && fs.readdirSync(out).filter(f => /^steps-d+.jpg$/.test(f)).length === have.length;
  const files = same ? have : await SC.sheets(list.map(x => ({ title: x.title, jpeg: fs.readFileSync(file(x.k)) })), out, { prefix: 'steps', width: 1280 });
  if (!same) fs.writeFileSync(stamp, sheetKey);
  console.log('Review: ' + files.length + ' pictures (two steps each' + (same ? ', unchanged' : '') + ') and ' + path.join(out, 'steps.md'));
  const off = steps.map((s, k) => unseen[k].length ? 'step ' + (k + 1) + ' ' + unseen[k].map(id => '#' + id).join(', ') : null).filter(Boolean);
  if (off.length) console.log('NOT IN VIEW (explained, but not in view in the ' + VIEW.width + 'x' + VIEW.height + ' window; steps.md): ' + off.join(' · '));
  if (sc) console.log('To review: ' + sc.filter(x => x.change === 'adapted').length + ' adapted and ' + sc.filter(x => x.change === 'personalized').length + ' personalized steps; ' + sc.filter(x => x.change === 'unchanged').length + ' unchanged (approved with the reference).');
  console.log(!todo.length ? 'Every step is unchanged since it was last pictured.' : todo.length === steps.filter((_, k) => look(k)).length ? 'All ' + todo.length + ' steps pictured.' : 'Pictured again (changed): step' + (todo.length > 1 ? 's ' : ' ') + todo.map(k => k + 1).join(', ') + '; the other ' + (steps.length - todo.length) + ' are unchanged.');
}
module.exports = { readBuilt, stepKeys, areas, scope, markReport };
if (require.main === module) main().catch(e => { console.error('ERROR: ' + (e && e.message || e)); process.exit(1); });
