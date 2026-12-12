'use strict';
// Worker thread of the customer quick check (customize.js personalizeScreens): personalizes the screens it is given with the content map,
// the same work as the main thread does for one screen, so the screens a map edit changed are done side by side.
//   workerData: { map, scan: [source, flags] | null, items: [{ file, node, f }] }  →  postMessage([{ f, c }])
const { parentPort, workerData } = require('worker_threads');
const T = require('../content/text.js'), BCX = require('./content.js');
const { map, scan, items } = workerData, pl = BCX.plan(map), full = scan ? new RegExp(scan[0], scan[1]) : null;
parentPort.postMessage(items.map(({ file, node, f }) => {
  const x = T.readPacked(file), r = T.personalize(x.html, T.compile(map, node), node, { collect: true, scan: full });
  const before = T.entered(x.html), after = T.entered(r.html);
  return { f, c: { hits: BCX.distinctHits(r.hits), problems: r.problems, entered: before.map((e, i) => ({ ...e, after: after[i]?.value ?? e.value })), finals: BCX.keepFinals(r.finals, pl), match: r.match } };
}));
