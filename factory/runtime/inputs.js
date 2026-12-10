'use strict';
const PATHS = require('../platform/paths.js');
/**
 * Product Experience Builder: reading a flow folder for the player (Phase 2A; moved verbatim from the demo builder). A recording,
 * Reference Demo, customer demo or guide recording folder: flow, chapters and the screens the flow can use.
 *
 *   loadInputs(dir, chaptersFile?)   { flow, captureData, captureViewports, captureNames, captureIds, chapters, chaptersFile, missing }
 *   editsFileOf(dir)                 the folder's saved edits file (edits/<id>.edits.json)
 *   loadChapters(file, flow)         chapters from a chapters file, else one per MODAL step
 */
const fs   = require('fs');
const path = require('path');
const die = msg => { console.error('ERROR:', msg); process.exit(1); };
const warn = msg => { console.warn('WARN:', msg); };

// Reads a reference/demo folder: flow, chapters and the capture blobs used by the flow.
function loadInputs(refDir, chaptersArg) {
  const internalDir = PATHS.internal(refDir);
  for (const f of ['captures-manifest.json', 'flow.json']) {
    if (!fs.existsSync(path.join(internalDir, f))) die(`Missing ${f} in ${internalDir}`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(internalDir, 'captures-manifest.json'), 'utf8'));
  const flow     = JSON.parse(fs.readFileSync(path.join(internalDir, 'flow.json'), 'utf8'));
  const previewsDir = path.join(internalDir, 'previews');

  // Capture DATA blobs (gzip+base64 from the M01 previews) for every captured screen, so edited
  // stories may use any of them; demo.html embeds only the screens its steps use.
  const usedNodeKeys = new Set(flow.steps.map(s => s.node_key).filter(Boolean));
  const captureData = {}, captureViewports = {}, captureNames = {}, captureIds = {};
  let missing = 0;
  const ST = require('../platform/store.js'); ST.forPreviews(previewsDir);   // packed (skeleton) previews resolve their parts
  const TX = require('../content/text.js'), baseline = TX.baselineMap(refDir);   // optional baseline content-map (_internal/content-map.json)
  for (const cap of manifest.captures) {
    if (captureData[cap.node_key]) continue;
    const previewFile0 = path.join(previewsDir, `${cap.node_key}.html`);
    if (!usedNodeKeys.has(cap.node_key) && !fs.existsSync(previewFile0)) continue;
    const previewFile = path.join(previewsDir, `${cap.node_key}.html`);
    if (!fs.existsSync(previewFile)) { warn(`Preview missing for ${cap.node_key} — capture will be blank`); missing++; continue; }
    const m = fs.readFileSync(previewFile, 'utf8').match(/const DATA = "([^"]+)"/);
    if (!m) { warn(`No DATA found in preview for ${cap.node_key}`); missing++; continue; }
    captureData[cap.node_key]      = baseline ? require('zlib').gzipSync(Buffer.from(TX.baselineHtml(baseline, ST.readScreen(previewFile).html, cap.node_key), 'utf8'), { level: 9 }).toString('base64') : m[1];
    captureViewports[cap.node_key] = cap.viewport;
    captureNames[cap.node_key]     = cap.source_name || '';
    captureIds[cap.node_key]       = cap.id;
  }
  const chaptersFile = chaptersArg || (fs.existsSync(path.join(refDir, 'chapters.json')) ? path.join(refDir, 'chapters.json') : null);
  const chapters = loadChapters(chaptersFile, flow);
  return { flow, captureData, captureViewports, captureNames, captureIds, chapters, chaptersFile, missing };
}

// The demo's current saved edits, written by the Studio's Save: <dir>/edits/<id>.edits.json
const editsFileOf = dir => path.join(dir, 'edits', path.basename(dir) + '.edits.json');

// Chapters file: { "chapters": [{ "id"?, "title": "...", "product"?, "from_step": <1-based step number>, "concepts"?: ["<product>/<concept id>"] }] }.
// Without a file, a chapter starts at step 1 and at every MODAL step.
function loadChapters(file, flow) {
  if (file) {
    const list = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')).chapters || [];
    return list.map(c => ({ ...(c.id ? { id: String(c.id) } : {}), title: String(c.title), start: Math.max(0, (c.from_step | 0) - 1), ...(c.product ? { product: String(c.product) } : {}), ...(Array.isArray(c.concepts) && c.concepts.length ? { concepts: c.concepts } : {}) }))
      .filter(c => c.start < flow.steps.length).sort((a, b) => a.start - b.start);
  }
  return flow.steps.map((s, i) => ({ s, i }))
    .filter(({ s, i }) => i === 0 || s.appearance === 'MODAL')
    .map(({ s, i }) => ({ title: s.title || `Part ${i + 1}`, start: i }));
}

module.exports = { loadInputs, editsFileOf, loadChapters };
