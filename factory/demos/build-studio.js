#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — Demo Studio builder (M04)
 *
 * Builds the internal editor for one reference or customer demo. The Studio is separate from the
 * customer-facing demo.html; both use the same player, themes and captures.
 *
 * Usage:
 *   node factory/demos/build-studio.js --input <a demo folder: library/references/demos/<id> | experiences/<context>/demos/<id>> [--output <file.html>] [--kind Reference|Customer]
 *
 * Output: <input>/studio.html (default). The Studio opens with the demo's saved edits
 * (<input>/edits/<id>.edits.json, written by its Save) and builds the final demo.html itself
 * ("Build demo"), or rebuild from the command line with:  node factory/demos/build-demo.js --input <dir>
 */

const fs = require('fs');
const path = require('path');
const B = { ...require('../runtime/player/core.js'), ...require('../runtime/inputs.js') };
const PATHS = require('../platform/paths.js');
const PACK = require('../platform/pack.js');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!args.input) { console.error('ERROR: --input <demo-dir> is required'); process.exit(1); }
const dir = path.resolve(args.input);
const out = path.resolve(args.output || path.join(dir, 'studio.html'));
const read = f => fs.readFileSync(path.join(__dirname, 'studio', f), 'utf8');

const { flow, captureData, captureViewports, captureNames, captureIds, chapters, missing } = B.loadInputs(dir, args.chapters);
// every captured screen (a story may switch to any of them), shared assets stored once (platform/pack.js)
const packed = PACK.pack(require('../content/clean.js').deliverable(captureData));
const DP = require('../runtime/player/demo-parts.js'), themes = DP.themes();
const kind = args.kind || (PATHS.kindOf(dir)?.stage === 'outputs' ? 'Customer' : 'Reference');   // demo outputs (experiences/<context>/demos/ in layout 2)
const title = flow.title || 'Demo';
const slug = path.basename(dir);

// The demo's saved edits (if any) become the Studio's starting point, so reopening works in any browser
const editsPath = B.editsFileOf(dir);
let saved = null, rejected = false;
if (fs.existsSync(editsPath)) {
  try {
    saved = JSON.parse(fs.readFileSync(editsPath, 'utf8'));
    const v = require('../runtime/edits.js').validate(saved, flow, chapters);
    if (!v.ok) { console.warn(`WARN: saved edits ignored (${v.errors.join('; ')})`); saved = null; rejected = true; }
  } catch { console.warn('WARN: saved edits file is not valid JSON; ignored'); saved = null; rejected = true; }
}

const parts = DP.demoParts({ flow, captureData });
const player = { css: parts.css, js: parts.playerJs, extraJs: parts.extraJs, stage: parts.stage, canvasJs: read('canvas.js') };
const assembleJs = fs.readFileSync(path.join(__dirname, '..', 'runtime', 'player', 'assemble.js'), 'utf8');
for (const [k, v] of Object.entries({ ...player, assembleJs })) if (/<\/script/i.test(v)) { console.error(`ERROR: ${k} contains </script>`); process.exit(1); }

const safe = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svg = d => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Studio · ${esc(title)}</title>
<style>${read('studio.css')}</style>
</head>
<body>
<header class="sd-top">
  <div class="sd-brand"><span class="sd-logo" aria-hidden="true"></span><span>Studio</span></div>
  <div class="sd-doc"><span id="sd-title" class="sd-doctitle"></span><span id="sd-kind" class="sd-kind"></span></div>
  <div class="sd-mode" role="group" aria-label="Mode"><button type="button" data-mode="edit">Edit</button><button type="button" data-mode="preview" title="Preview with the presentation player (P)">Preview</button></div>
  <div class="sd-topright">
    <span id="sd-changes" class="sd-changes"></span>
    <span id="sd-status" class="sd-status" aria-live="polite"></span>
    <span class="sd-vsep" aria-hidden="true"></span>
    <button type="button" id="sd-undo" class="sd-icon" title="Undo (⌘Z)" aria-label="Undo">${svg('<path d="M5.5 3 2.5 6l3 3"/><path d="M2.5 6h7a4 4 0 0 1 0 8H7"/>')}</button>
    <button type="button" id="sd-redo" class="sd-icon" title="Redo (⇧⌘Z)" aria-label="Redo">${svg('<path d="M10.5 3l3 3-3 3"/><path d="M13.5 6h-7a4 4 0 0 0 0 8H9"/>')}</button>
    <button type="button" id="sd-build" class="sd-btn" title="Build the final presentation: one offline demo.html with the saved edits">Build demo</button>
    <button type="button" id="sd-save" class="sd-btn sd-primary" title="Save edits to this demo's edits file (⌘S)">Save</button>
    <button type="button" id="sd-more" class="sd-icon" title="More" aria-label="More">${svg('<circle cx="3.5" cy="8" r=".9" fill="currentColor"/><circle cx="8" cy="8" r=".9" fill="currentColor"/><circle cx="12.5" cy="8" r=".9" fill="currentColor"/>')}</button>
  </div>
</header>
<div id="sd-banner" class="sd-banner" hidden></div>
<div class="sd-body">
  <aside class="sd-left" aria-label="Chapters and steps">
    <header class="sd-panelhead">
      <h2>Story</h2>
      <button type="button" id="sd-add-chapter" class="sd-hbtn" title="Add a chapter at the end of the story">${svg('<path d="M3 3.5h10M3 8h6M3 12.5h6"/><path d="M12 9.5v5M9.5 12h5"/>')}<span>Chapter</span></button>
      <button type="button" id="sd-add-step" class="sd-hbtn sd-hbtn-main" title="Add a step after the current step, using its screen or another captured screen">${svg('<path d="M8 3v10M3 8h10"/>')}<span>Step</span></button>
      <button type="button" id="sd-screens" class="sd-icon" aria-pressed="true" title="Show screen thumbnails" aria-label="Show screen thumbnails"></button>
      <button type="button" id="sd-collapse-left" class="sd-icon sd-collapse" title="Collapse panel" aria-label="Collapse panel">${svg('<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6 2.5v11"/>')}</button>
    </header>
    <nav id="sd-tree" class="sd-tree"></nav>
  </aside>
  <main class="sd-center">
    <div class="sd-cvbar">
      <div class="sd-cvnav">
        <button type="button" id="sd-cv-prev" class="sd-icon" title="Previous step (↑)" aria-label="Previous step">${svg('<path d="M10 3 5 8l5 5"/>')}</button>
        <span id="sd-cv-count" class="sd-cvcount"></span>
        <button type="button" id="sd-cv-next" class="sd-icon" title="Next step (↓)" aria-label="Next step">${svg('<path d="m6 3 5 5-5 5"/>')}</button>
      </div>
      <div class="sd-cvinfo"><b id="sd-cv-title"></b><span id="sd-cv-screen"></span></div>
      <span class="sd-cvhint">Click any element to inspect it</span>
      <button type="button" id="sd-cv-overlays" class="sd-icon" title="Show narration and highlights on the canvas" aria-label="Toggle narration and highlights" aria-pressed="false"></button>
    </div>
    <div class="sd-pickbar" role="status">${svg('<path d="M3 2.5 12.5 7 8.5 8.5 7 12.5z"/>')}<span id="sd-pickbar-text"></span><button type="button" id="sd-pickbar-cancel" class="sd-link">Cancel · Esc</button></div>
    <div id="sd-canvas" class="sd-canvas is-loading"><iframe id="sd-edit" title="Edit canvas"></iframe></div>
  </main>
  <aside class="sd-right" aria-label="Properties">
    <div class="sd-tabs" role="tablist">
      <button type="button" role="tab" data-tab="step">Step</button>
      <button type="button" role="tab" data-tab="element">Element</button>
      <button type="button" role="tab" data-tab="demo">Demo</button>
      <button type="button" id="sd-collapse-right" class="sd-icon sd-collapse" title="Collapse panel" aria-label="Collapse panel">${svg('<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M10 2.5v11"/>')}</button>
    </div>
    <div id="sd-props" class="sd-props"></div>
  </aside>
  <div id="sd-preview" class="sd-preview"></div>
</div>
<div id="sd-toast" class="sd-toast" role="status" aria-live="polite"></div>
<input type="file" id="sd-file" accept="application/json,.json" hidden>
<script>
const STUDIO_DATA = ${safe({ parts: packed.parts, uses: packed.uses,
  title, kind, slug, flow, chapters, names: captureNames, capIds: captureIds, viewports: captureViewports, themes,
  defaultTheme: DP.THEME, brand: require('../platform/ecosystems.js').brandOf(JSON.parse(fs.readFileSync(require('../platform/paths.js').internal(dir, 'captures-manifest.json'), 'utf8')).captures.filter(c => flow.steps.some(s => s.node_key === c.node_key))), player, captures: packed.captures,
  saved, editsFile: path.basename(editsPath), dir: (r => (!r || r.startsWith('..') ? dir : r))(path.relative(require('../platform/paths.js').ROOT, dir)),
})};
</script>
<script>${read('appearance.js')}</script>
<script>${fs.readFileSync(path.join(__dirname, '..', 'runtime', 'edits.js'), 'utf8')}</script>
<script>${assembleJs}</script>
<script>window.DemoUnnest = ${require('../capture/nesting.js').unnest.toString()};</script>
<script>window.DemoExpand = ${PACK.expandSource};</script>
<script>${read('studio.js')}</script>
</body>
</html>`;

fs.writeFileSync(out, html, 'utf8');
console.log(`Studio written: ${out}`);
console.log(`  Saved edits: ${rejected ? 'ignored (see warning); the Studio starts from the original' : saved ? path.relative(process.cwd(), editsPath) + ' · revision ' + (saved.revision || 0) : 'none yet (Save in the Studio creates ' + path.relative(process.cwd(), editsPath) + ')'}`);
console.log(`  ${kind} · ${flow.steps.length} steps · ${Object.keys(captureData).length} screens · ${chapters.length} chapters · ${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB${missing ? ` · ${missing} missing captures` : ''}`);
