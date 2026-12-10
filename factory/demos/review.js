#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder: review pictures of a built Presales Demo (Phase 3). Walks the demo as the audience sees it and
 * writes, into the workspace cache, sheets of four steps each plus steps.md (title, narration, explained area, click) for one
 * focused quality review (factory/standards/demos/REVIEW.md). Derived data: nothing is written into the demo.
 *
 *   node factory/demos/review.js --input <demo folder>
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), { launch } = require('../platform/browser.js'), { loadJSON, readJSON } = require('../platform/util.js'), C = require('../evidence/lookup.js'), SC = require('./screens.js'), B = require('../runtime/inputs.js'), DP = require('../runtime/player/demo-parts.js');
(async () => {
  const i = process.argv.indexOf('--input'); if (i < 0) { console.error('ERROR: usage: review.js --input <demo folder>'); process.exit(1); }
  const dir = path.resolve(process.argv[i + 1]), flow = loadJSON(PATHS.internal(dir, 'flow.json')), ch = (readJSON(path.join(dir, 'chapters.json')) || {}).chapters || [], ev = readJSON(PATHS.internal(dir, 'intelligence', 'evidence.json'));
  const starts = new Map(ch.map(c => [c.from_step - 1, c.title])), lab = (s, sel) => { const id = sel && sel.nv_id, sc = ev && ev.screens.find(x => x.node_key === s.node_key), it = sc && id && C.itemOn(sc, id); return id ? '#' + id + (it ? ' ' + it.kind + ' "' + it.label + '"' : '') + (sel.with ? ' with ' + sel.with.map(w => { const q = sc && C.itemOn(sc, w); return '#' + w + (q ? ' "' + String(q.label).slice(0, 40) + '"' : ''); }).join(', ') : '') : '—'; };
  const out = PATHS.cache('review', path.basename(dir)); fs.mkdirSync(out, { recursive: true });
  const typed = new Map((() => { const x = B.loadInputs(dir); return DP.typedInputs(x.flow, x.captureData); })().map(t => [t.to, t.text]));
  const marks = [], list = () => fs.writeFileSync(path.join(out, 'steps.md'), flow.steps.map((s, k) => (starts.has(k) ? '\n## ' + starts.get(k) + '\n\n' : '') + '- **' + (k + 1) + '. ' + s.title + '** (' + s.appearance + '): ' + C.stepParas(s).join(' / ') + '\n  explains ' + lab(s, s.selector) + ' · ' + marks[k] + ' · click ' + lab(s, ((s.beacons || [])[0] || {}).selector) + (typed.has(s.node_key) ? ' · played live: types "' + typed.get(s.node_key) + '" first (the picture shows the empty field)' : '')).join('\n') + '\n');
  const b = await launch(), p = await b.newPage({ viewport: { width: 1536, height: 760 } }), shots = [];
  await p.goto('file:///' + path.join(dir, 'demo.html').split(path.sep).join('/'));
  const idle = async () => { await p.waitForFunction(() => window.DemoRuntime && DemoRuntime.active && DemoRuntime.active.settled, null, { timeout: 20000 }).catch(() => {}); };
  await idle();
  for (let k = 0; k < flow.steps.length; k++) {
    await p.evaluate(k => DemoRuntime.active.goStep(k), k); await p.waitForTimeout(250); await idle(); await p.waitForTimeout(starts.has(k) ? 4200 : 900);
    marks.push(flow.steps[k].appearance !== 'TOOLTIP' ? 'no highlight needed' : await p.evaluate(() => { const l = [...document.querySelectorAll('#dx-focus.in, .dx-focus.in')].map(e => e.getBoundingClientRect()); return l.length ? 'drawn: ' + l.map(r => Math.round(100 * r.width * r.height / (innerWidth * innerHeight)) + '%').join(' + ') + ' of the screen' : 'NO HIGHLIGHT DRAWN'; }));
    shots.push({ title: 'STEP ' + (k + 1) + ' · ' + flow.steps[k].title + (flow.steps[k].appearance === 'INVISIBLE' ? ' (silent)' : ''), jpeg: await p.screenshot({ type: 'jpeg', quality: 70 }) });
  }
  await b.close(); list();
  const files = await SC.sheets(shots, out, { prefix: 'steps', width: 1280 });
  console.log('Review: ' + files.length + ' pictures (two steps each) and ' + path.join(out, 'steps.md'));
})().catch(e => { console.error('ERROR: ' + (e && e.message || e)); process.exit(1); });
