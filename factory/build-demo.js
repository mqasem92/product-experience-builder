#!/usr/bin/env node
'use strict';

/**
 * INFA Demo Factory — Interactive Demo Builder
 *
 * Packages normalized captures + flow (+ the demo's saved Studio edits) into one self-contained,
 * offline demo.html: player, all themes and the screens the story uses; no editor code, no external files.
 *
 * Usage:
 *   node factory/build-demo.js --input <references/demos/id | outputs/demos/customer/id>   rebuild <input>/demo.html
 *     [--output <dir-or-file.html>]   default: the input folder
 *     [--edits <file.edits.json>]     default: <input>/edits/<id>.edits.json when it exists (saved by the Studio)
 *     [--original]                    ignore saved edits (faithful original journey)
 *     [--appearance <file.appearance.json>]  apply a saved appearance (theme, accent, tooltip style)
 *     [--theme <name>] [--title <text>] [--chapters <file>]
 *
 * Each applied edits revision is archived once under <input>/edits/history/.
 */

const fs   = require('fs');
const path = require('path');
const NESTING = require('./capture/nesting.js');
const REACH = require('./capture/reach.js');
const PACK = require('./capture/pack.js');

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--input')  args.input  = argv[i + 1];
    if (argv[i] === '--output') args.output = argv[i + 1];
    if (argv[i] === '--title')  args.title  = argv[i + 1];
    if (argv[i] === '--theme')  args.theme  = argv[i + 1];
    if (argv[i] === '--chapters') args.chapters = argv[i + 1];
    if (argv[i] === '--edits') args.edits = argv[i + 1];
    if (argv[i] === '--appearance') args.appearance = argv[i + 1];
    if (argv[i] === '--original') args.original = true;
  }
  if (!args.input)  die('--input <reference-dir> is required');
  args.output = args.output || args.input;
  if (!fs.existsSync(path.resolve(args.input))) die(`Input not found: ${args.input}`);
  return args;
}

function die(msg)  { console.error('ERROR:', msg); process.exit(1); }
function warn(msg) { console.warn('WARN:', msg); }
function log(msg)  { console.log(msg); }

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

// Reads a reference/demo folder: flow, chapters and the capture blobs used by the flow.
function loadInputs(refDir, chaptersArg) {
  const internalDir = path.join(refDir, '_internal');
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
  const TX = require('./customer/text.js'), baseline = TX.baselineMap(refDir);   // optional baseline content-map (_internal/content-map.json)
  for (const cap of manifest.captures) {
    if (captureData[cap.node_key]) continue;
    const previewFile0 = path.join(previewsDir, `${cap.node_key}.html`);
    if (!usedNodeKeys.has(cap.node_key) && !fs.existsSync(previewFile0)) continue;
    const previewFile = path.join(previewsDir, `${cap.node_key}.html`);
    if (!fs.existsSync(previewFile)) { warn(`Preview missing for ${cap.node_key} — capture will be blank`); missing++; continue; }
    const m = fs.readFileSync(previewFile, 'utf8').match(/const DATA = "([^"]+)"/);
    if (!m) { warn(`No DATA found in preview for ${cap.node_key}`); missing++; continue; }
    captureData[cap.node_key]      = baseline ? require('zlib').gzipSync(Buffer.from(TX.baselineHtml(baseline, require('zlib').gunzipSync(Buffer.from(m[1], 'base64')).toString('utf8'), cap.node_key), 'utf8'), { level: 9 }).toString('base64') : m[1];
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

async function main() {
  const args   = parseArgs(process.argv);
  const refDir = path.resolve(args.input);
  log(`Building demo from: ${refDir}`);
  let { flow, captureData, captureViewports, chapters, chaptersFile, missing } = loadInputs(refDir, args.chapters);
  log(`Flow steps: ${flow.steps.length}${missing ? `, ${missing} captures missing` : ''}`);
  const DemoEdits = require('./studio/edits.js');
  const themes = loadThemes();

  // Saved Studio edits: validated against this demo's identity, applied over the original
  let appearance = null, revision = 0;
  const editsPath = args.original ? null : args.edits ? path.resolve(args.edits) : fs.existsSync(editsFileOf(refDir)) ? editsFileOf(refDir) : null;
  if (args.edits && !fs.existsSync(editsPath)) die(`Edits file not found: ${args.edits}`);
  if (editsPath) {
    let edits;
    try { edits = JSON.parse(fs.readFileSync(editsPath, 'utf8')); } catch (e) { die(`Edits file is not valid JSON: ${editsPath}`); }
    const v = DemoEdits.validate(edits, flow, chapters);
    v.warnings.forEach(w => warn(w));
    if (!v.ok) die(`Edits rejected (${path.relative(process.cwd(), editsPath)}): ${v.errors.join('; ')}`);
    ({ flow, chapters, appearance } = DemoEdits.apply(flow, chapters, edits));
    revision = edits.revision || 0;
    log(`Edits applied: ${path.relative(process.cwd(), editsPath)} · revision ${revision}; ${flow.steps.length} steps in ${chapters.length} chapters`);
    // Keep every applied revision recoverable (once per revision)
    if (path.dirname(editsPath) === path.join(refDir, 'edits')) {
      const hist = path.join(refDir, 'edits', 'history', path.basename(refDir) + '.edits.r' + revision + '.json');
      if (!fs.existsSync(hist)) { fs.mkdirSync(path.dirname(hist), { recursive: true }); fs.copyFileSync(editsPath, hist); log(`Archived: ${path.relative(process.cwd(), hist)}`); }
    }
  } else log(args.original ? 'Edits: ignored (--original)' : 'Edits: none saved — original journey');
  // Saved appearance (reusable across demos) overrides the edits' appearance
  if (args.appearance) {
    let file;
    try { file = JSON.parse(fs.readFileSync(path.resolve(args.appearance), 'utf8')); } catch (e) { die(`Cannot read appearance file: ${args.appearance}`); }
    const a = DemoEdits.readAppearance(file, Object.keys(themes));
    if (!a.ok) die(`Appearance rejected: ${a.error}`);
    appearance = { ...(appearance || {}), ...Object.fromEntries(Object.entries(a.appearance).filter(([, v]) => v)) };
    log(`Appearance applied: ${path.relative(process.cwd(), path.resolve(args.appearance))}`);
  }

  // Determine output path
  let outPath = path.resolve(args.output);
  if (!outPath.endsWith('.html')) {
    fs.mkdirSync(outPath, { recursive: true });
    outPath = path.join(outPath, 'demo.html');
  } else {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
  }

  const title        = args.title || flow.title || 'Demo';
  const defaultTheme = args.theme || appearance?.theme || 'keynote';
  if (!themes[defaultTheme]) die(`Unknown theme "${defaultTheme}". Available: ${Object.keys(themes).join(', ')}`);
  log(`Themes: ${Object.keys(themes).join(', ')} (default ${defaultTheme}; switch with ?theme=<name>)`);
  log(`Chapters: ${chapters.length}${chaptersFile ? '' : ' (derived)'}`);
  // Shared assets stored once (byte-identical screens; see capture/pack.js), only for the screens this story uses
  const used = new Set(flow.steps.map(s => s.node_key));
  const t0 = Date.now(), packed = PACK.pack(Object.fromEntries(Object.entries(captureData).filter(([k]) => used.has(k))));
  log(`Shared assets: ${Object.keys(packed.parts).length} parts for ${packed.stats.screens} screens (${packed.stats.cached} cached) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  let built;
  try {
    built = buildDemo(title, flow, packed.captures, captureViewports, themes, defaultTheme, chapters,
      { accent: appearance?.accent || null, tooltip: appearance?.tooltip || null }, { demoId: flow.id, editsRevision: revision }, packed);
  } catch (e) { die(e.message); }

  fs.writeFileSync(outPath, built.html, 'utf8');
  const sizeMB = (Buffer.byteLength(built.html, 'utf8') / 1e6).toFixed(1);
  log(`\nDemo written: ${outPath}`);
  log(`  Size:    ${sizeMB} MB`);
  log(`  Steps:   ${flow.steps.length}`);
  log(`  Captures: ${built.screens}`);
  if (missing > 0) warn(`  ${missing} captures missing — rebuild previews first`);
}

// ---------------------------------------------------------------------------
// Demo HTML builder
// ---------------------------------------------------------------------------

// Themes are presentation only and all embedded, so one demo file renders in any theme.
// Each factory/themes/<name>/ has shell.html (page chrome with {{STAGE}}, optional {{TOOLS}}
// and {{TITLE}}), optional theme.css and theme.js. "plain" is the original M02 shell.
// Template families: a theme.json { "family": "guide" } marks a Guide Template (e.g. coach); demos embed only
// the demo family (themes without theme.json), guides only the guide family.
function loadThemes(family = 'demo') {
  const root = path.join(__dirname, 'themes');
  const themes = family === 'demo' ? { plain: { css: '', shell: DEFAULT_SHELL, js: '' } } : {};
  for (const name of fs.existsSync(root) ? fs.readdirSync(root).sort() : []) {
    const dir = path.join(root, name);
    const read = f => fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '';
    const shell = read('shell.html');
    if (!shell) continue;
    if (((read('theme.json') && JSON.parse(read('theme.json')).family) || 'demo') !== family) continue;
    if (!shell.includes('{{STAGE}}')) die(`Theme shell must contain {{STAGE}}: ${dir}`);
    themes[name] = { css: read('theme.css'), shell, js: read('theme.js') };
  }
  return themes;
}

const CONTROLS_CSS = fs.readFileSync(path.join(__dirname, 'player', 'controls.css'), 'utf8');
const CONTROLS_JS  = fs.readFileSync(path.join(__dirname, 'player', 'appearance.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'player', 'controls.js'), 'utf8');

// Chapters file: { "chapters": [{ "title": "...", "from_step": <1-based step number> }] }.
// Without a file, a chapter starts at step 1 and at every MODAL step.
function loadChapters(file, flow) {
  if (file) {
    const list = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')).chapters || [];
    return list.map(c => ({ title: String(c.title), start: Math.max(0, (c.from_step | 0) - 1) }))
      .filter(c => c.start < flow.steps.length).sort((a, b) => a.start - b.start);
  }
  return flow.steps.map((s, i) => ({ s, i }))
    .filter(({ s, i }) => i === 0 || s.appearance === 'MODAL')
    .map(({ s, i }) => ({ title: s.title || `Part ${i + 1}`, start: i }));
}

const STAGE_HTML = `<div id="stage">
    <div id="demo-wrap">
      <div id="scaler">
        <iframe id="frame-a" sandbox="allow-same-origin" title="Demo screen"></iframe>
        <iframe id="frame-b" sandbox="allow-same-origin" title="Demo screen"></iframe>
      </div>
      <div id="overlay"></div>
    </div>
    <div id="loading-indicator" aria-live="polite" aria-label="Loading…"></div>
  </div>`;

const DEFAULT_SHELL = `<div id="app">
  {{STAGE}}
  <div id="nav-bar">
    <button id="btn-prev" aria-label="Previous step" disabled>&#8592;</button>
    <div id="nav-center" data-pc-chapters role="button" tabindex="0" title="Chapters (K)" aria-label="Chapters (K)">
      <div id="step-title"></div>
      <div id="progress-bar"><div id="progress-fill"></div></div>
      <div id="step-count"></div>
    </div>
    <button id="btn-next" aria-label="Next step">&#8594;</button>
    {{TOOLS}}
  </div>
</div>`;

const { assembleDemo } = require('./player/assemble.js');
const PARTS = () => ({ css: CSS, controlsCss: CONTROLS_CSS, playerJs: PLAYER_JS, controlsJs: CONTROLS_JS, stage: STAGE_HTML });
// packed: { parts, uses } from capture/pack.js when captureData holds packed screens
function buildDemo(title, flow, captureData, captureViewports, themes, defaultTheme, chapters = [], appearance = {}, source = {}, packed = null) {
  return assembleDemo(PARTS(), { title, flow, chapters, captures: captureData, parts: packed?.parts, uses: packed?.uses, viewports: captureViewports, themes, defaultTheme, appearance, source });
}
function buildDemoHtml(...a) { return buildDemo(...a).html; }

// ---------------------------------------------------------------------------
// Player CSS
// ---------------------------------------------------------------------------

const CSS = `
*, *::before, *::after { box-sizing: border-box; }

html, body {
  margin: 0; padding: 0;
  width: 100%; height: 100%;
  overflow: hidden;
  background: #111;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}

#app {
  display: flex;
  flex-direction: column;
  width: 100vw; height: 100vh;
}

/* Stage slot: the theme shell reserves this area; the stage is kept exactly over it */
#stage-slot { flex: 1; position: relative; min-height: 0; }
/* Stage: outside the shell so theme switches never reload the captures */
#stage {
  position: fixed;
  z-index: 1;
  left: 0; top: 0; width: 0; height: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0d0d0d;
}

/* demo-wrap: sized at SCALED capture dimensions, centered by flex parent */
#demo-wrap {
  position: relative;
  flex-shrink: 0;
}

/* scaler: capture-sized div, visually scaled via transform */
#scaler {
  position: absolute;
  top: 0; left: 0;
  transform-origin: top left;
}

#frame-a, #frame-b {
  position: absolute;
  top: 0; left: 0;
  border: none;
  display: none;
  background: transparent;
}

/* overlay: same size as demo-wrap, on top */
#overlay {
  position: absolute;
  top: 0; left: 0;
  pointer-events: none;
  overflow: hidden;
}

/* Loading indicator */
#loading-indicator {
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  width: 36px; height: 36px;
  border: 3px solid rgba(255,255,255,0.15);
  border-top-color: rgba(255,255,255,0.7);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  display: none;
  pointer-events: none;
}
@keyframes spin { to { transform: translate(-50%,-50%) rotate(360deg); } }

/* Nav bar */
#nav-bar {
  flex-shrink: 0;
  height: 52px;
  background: #1a1a1a;
  border-top: 1px solid #2a2a2a;
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 12px;
  user-select: none;
}

#nav-bar button {
  background: #2a2a2a;
  color: #ccc;
  border: 1px solid #3a3a3a;
  border-radius: 6px;
  width: 36px; height: 36px;
  font-size: 16px;
  cursor: pointer;
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  transition: background 0.15s, color 0.15s;
}
#nav-bar button:hover:not(:disabled) { background: #3a3a3a; color: #fff; }
#nav-bar button:disabled { opacity: 0.35; cursor: default; }

#nav-center {
  flex: 1;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
  overflow: hidden;
}

#step-title {
  font-size: 12px;
  font-weight: 500;
  color: #ddd;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

#progress-bar {
  width: 100%; max-width: 400px;
  height: 3px;
  background: #333;
  border-radius: 2px;
  overflow: hidden;
}

#progress-fill {
  height: 100%;
  background: #4a9eff;
  border-radius: 2px;
  transition: width 0.3s ease;
}

#step-count {
  font-size: 11px;
  color: #666;
}

/* ---- Overlay elements ---- */

/* Backdrop (for MODAL steps or steps with settings.backdrop) */
.step-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0,0,0,0.5);
  pointer-events: auto;
}

/* Modal dialog */
.step-modal {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
}
.step-modal-box {
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.4);
  max-width: 480px;
  width: 90%;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  animation: modal-in 0.2s ease;
}
@keyframes modal-in { from { opacity:0; transform: scale(0.95) translateY(8px); } to { opacity:1; transform: none; } }
.step-modal-title {
  font-size: 18px;
  font-weight: 600;
  color: #111;
  line-height: 1.3;
}
.step-modal-body {
  font-size: 14px;
  line-height: 1.6;
  color: #444;
}
.step-modal-body p { margin: 0 0 8px; }
.step-modal-body p:last-child { margin-bottom: 0; }
.step-modal-body strong { font-weight: 600; }
.step-modal-body em { font-style: italic; }
.step-modal-body ul, .step-modal-body ol { margin: 4px 0 4px 18px; padding: 0; }
.step-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

/* Tooltip */
.step-tooltip {
  position: absolute;
  pointer-events: auto;
  max-width: 320px;
  min-width: 200px;
}
.step-tooltip-box {
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.25);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  animation: tooltip-in 0.15s ease;
}
@keyframes tooltip-in { from { opacity:0; transform: translateY(4px); } to { opacity:1; transform: none; } }
.step-tooltip-title {
  font-size: 13px;
  font-weight: 600;
  color: #111;
  line-height: 1.3;
}
.step-tooltip-body {
  font-size: 13px;
  line-height: 1.55;
  color: #444;
}
.step-tooltip-body p { margin: 0 0 6px; }
.step-tooltip-body p:last-child { margin-bottom: 0; }
.step-tooltip-body strong { font-weight: 600; }
.step-tooltip-body em { font-style: italic; }
.step-tooltip-body ul, .step-tooltip-body ol { margin: 2px 0 2px 16px; padding: 0; }
.step-tooltip-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 2px;
}

.step-meta { display: none; }

/* Narration hidden: product, highlights and beacons stay; cards and dimming go */
body[data-narration-off] .step-tooltip,
body[data-narration-off] .step-modal,
body[data-narration-off] .step-backdrop { display: none !important; }

/* Bidirectional text: narration follows its own language; counts stay "4 / 34"; arrows mirror in RTL */
.step-tooltip-title, .step-tooltip-body, .step-modal-title, .step-modal-body, .step-tooltip-body > *, .step-modal-body > * { unicode-bidi: plaintext; }
.step-meta-index, #step-count { direction: ltr; unicode-bidi: isolate; }
.dir-arrow { display: inline-block; }

/* Target highlight box */
.target-highlight {
  position: absolute;
  border: 2px solid rgba(74,158,255,0.8);
  border-radius: 3px;
  pointer-events: none;
}
/* Spotlight: dims everything outside the target when settings.backdrop is true */
.target-highlight.spotlight {
  box-shadow: 0 0 0 3000px rgba(0,0,0,0.4);
}

/* Beacon: small exact circle with a soft ripple. Themes set colour via --accent only. */
.beacon-btn {
  position: absolute;
  box-sizing: border-box;
  width: 12px; height: 12px; min-width: 0; min-height: 0;
  padding: 0; margin: 0; font-size: 0; line-height: 0;
  border-radius: 50%;
  border: 2px solid #fff;
  background: var(--accent, #4a9eff);
  box-shadow: 0 1px 4px rgba(0,0,0,0.28);
  transform: translate(-50%, -50%);
  cursor: pointer;
  pointer-events: auto;
  appearance: none;
  transition: transform 0.15s ease;
}
.beacon-btn::before {
  content: ""; position: absolute; left: 50%; top: 50%;
  width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%;
  border: 1.5px solid var(--accent, #4a9eff); box-sizing: border-box;
  animation: beacon-ripple 2s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
  pointer-events: none;
}
.beacon-btn:hover { transform: translate(-50%, -50%) scale(1.15); }
@keyframes beacon-ripple {
  from { transform: scale(1); opacity: 0.7; }
  to   { transform: scale(2.6); opacity: 0; }
}

/* Focus zoom: narration fades while the camera moves, then reappears in place */
.step-tooltip { transition: opacity 0.2s ease; }
/* Target scrolled out of its panel: the step fades; a minimal pill leads back to it */
#overlay .target-highlight, #overlay .beacon-highlight, #overlay .beacon-btn, #overlay .step-tooltip { transition: filter 0.2s ease; }
#overlay.is-away .target-highlight, #overlay.is-away .beacon-highlight, #overlay.is-away .beacon-btn, #overlay.is-away .step-tooltip { filter: opacity(0); pointer-events: none; }
.step-away {
  position: absolute; z-index: 6; transform: translate(-50%, 0); pointer-events: auto; cursor: pointer;
  height: 22px; padding: 0 9px; border: 0; border-radius: 11px; font: 600 11px/22px var(--pc-font, system-ui, sans-serif);
  font-variant-numeric: tabular-nums; color: var(--pc-ink, #1b1c20); background: var(--pc-surface, #fff);
  box-shadow: var(--pc-shadow, 0 2px 10px rgba(0, 0, 0, 0.2)); opacity: 0.85; transition: opacity 0.2s ease;
  animation: step-away-in 0.25s ease both;
}
.step-away[data-dir="down"] { transform: translate(-50%, -100%); }
.step-away:hover { opacity: 1; }
.step-away[hidden] { display: none; }
@keyframes step-away-in { from { opacity: 0; } }
body[data-zooming] .step-tooltip { opacity: 0; transition: none; }

/* Beacon highlight box */
.beacon-highlight {
  position: absolute;
  border: 2px solid rgba(74,158,255,0.5);
  border-radius: 3px;
  background: rgba(74,158,255,0.07);
  pointer-events: none;
}

/* Action buttons shared style */
.btn-action {
  display: inline-flex; align-items: center; gap: 5px;
  background: #1a73e8;
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}
.btn-action:hover { background: #1557b0; }
.btn-action.secondary {
  background: transparent;
  color: #555;
  border: 1px solid #ddd;
}
.btn-action.secondary:hover { background: #f5f5f5; }
`;

// ---------------------------------------------------------------------------
// Player JavaScript (runs in browser)
// ---------------------------------------------------------------------------

const PLAYER_JS = `
(function() {
'use strict';
// restore elements the HTML parser cannot nest (factory/capture/nesting.js)
const unnestCapture = ${NESTING.unnest.toString()};
// visibility and reach model shared with the evidence extractor (factory/capture/reach.js)
const KIT = (${REACH.reachKit.toString()})();
// shared assets of the screens (factory/capture/pack.js): stored once, put back when a screen loads
const expandCapture = ${PACK.expandSource};
const CAPTURE_PART_DATA = typeof CAPTURE_PARTS !== 'undefined' ? CAPTURE_PARTS : {};
const partText = new Map();
async function captureHtml(nodeKey) {
  const raw = await decompressB64(CAPTURES[nodeKey]);
  const text = new Map(), tokens = s => [...new Set([...s.matchAll(/\\u0000([A-Za-z0-9_-]{16})\\u0000/g)].map(m => m[1]))];
  for (let want = tokens(raw), depth = 0; want.length && depth < 2; depth++) {   // style blocks may hold asset tokens
    for (const h of want) if (!partText.has(h)) partText.set(h, CAPTURE_PART_DATA[h] ? decompressB64(CAPTURE_PART_DATA[h]) : Promise.resolve(''));
    const got = await Promise.all(want.map(async h => [h, await partText.get(h)]));
    got.forEach(([h, t]) => text.set(h, t));
    want = [...new Set(got.flatMap(([, t]) => tokens(t)))].filter(h => !text.has(h));
  }
  return expandCapture(raw, h => text.get(h) || '');
}

// ---- state ----
let currentStep     = 0;
let currentScale    = 1;
let activeFrame     = 'a';
let navigating      = false;
const loadedInFrame = { a: null, b: null };

let zoom = 1, panX = 0, panY = 0;
let focusOn = false, focusAnim = 0;
let narrationOn = true;
let dimOn = true;
// Guide templates (factory/player/guide-runtime.js) take over the overlay, product clicks and screen changes
// through DemoPlayer.host(); demo templates never call it, so nothing below changes for them.
let HOST = null, fade = null;
// Studio edit canvas: same renderer, but clicks on the product never run demo actions
const EDIT_MODE = typeof STUDIO_EDIT !== 'undefined' && !!STUDIO_EDIT;
const $id = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---- keyboard: one handler for the player and every captured screen ----
const keyHandlers = [];
const frameHooks  = [];
const shortcuts   = [
  { keys: ['→', 'Space'], label: 'Next step' },
  { keys: ['←'], label: 'Previous step' },
];
function isTyping(t) {
  return !!(t && (t.isContentEditable || (t.closest && t.closest('input, textarea, select'))));
}
// Fields of the captured product are static replicas (typing there does nothing), so they never
// block the shortcuts; only the player's and Studio's own fields count as typing.
const inCapture = t => !!t && t.ownerDocument !== document;
function handleKey(e) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || (isTyping(e.target) && !inCapture(e.target))) return;
  for (const h of keyHandlers) if (h(e)) { e.preventDefault(); return; }
  if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') goToStep(currentStep + 1);
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') goToStep(currentStep - 1);
  else return;
  e.preventDefault();
}

// ---- themes: presentation only, switchable at any time ----
// The stage (both capture frames) lives outside the theme shell and is never moved, so
// switching themes never reloads captures or changes the current step. Each shell has a
// #stage-slot; the stage is kept exactly over it.
let themeName = THEMES[params.get('theme')] ? params.get('theme') : DEFAULT_THEME;
let themeDisposers = [];
const scope = {   // theme scripts register through this so a theme switch removes them cleanly
  on(t, type, fn, o) { t.addEventListener(type, fn, o); themeDisposers.push(() => t.removeEventListener(type, fn, o)); },
  key(fn) { keyHandlers.push(fn); themeDisposers.push(() => keyHandlers.splice(keyHandlers.indexOf(fn), 1)); },
  shortcut(sc) { shortcuts.push(sc); themeDisposers.push(() => shortcuts.splice(shortcuts.indexOf(sc), 1)); },
  cleanup(fn) { themeDisposers.push(fn); },
};
function mountShell() {
  const t = THEMES[themeName];
  let style = $id('theme-css');
  if (!style) { style = document.createElement('style'); style.id = 'theme-css'; document.head.appendChild(style); }
  style.textContent = t.css || '';
  document.body.dataset.theme = themeName;
  document.body.insertAdjacentHTML('afterbegin', t.shell
    .split('{{TITLE}}').join(esc(DEMO_TITLE))
    .replace('{{STAGE}}', '<div id="stage-slot"></div>')
    .replace('{{TOOLS}}', '<div class="pc-tools" id="pc-tools"></div>'));
  $id('btn-prev')?.addEventListener('click', () => goToStep(currentStep - 1));
  $id('btn-next')?.addEventListener('click', () => goToStep(currentStep + 1));
  slotObserver.disconnect();
  if ($id('stage-slot')) slotObserver.observe($id('stage-slot'));
}
function runThemeScript() {
  const js = THEMES[themeName].js;
  if (!js) return;
  const sc = document.createElement('script');
  sc.textContent = js;
  document.body.appendChild(sc);
  sc.remove();
}
function setTheme(name) {
  if (!THEMES[name] || name === themeName) return;
  themeDisposers.splice(0).reverse().forEach(fn => { try { fn(); } catch {} });
  $id('app')?.remove();
  document.body.className = '';
  themeName = name;
  mountShell();
  document.dispatchEvent(new CustomEvent('demo:theme', { detail: { theme: name } }));
  runThemeScript();
  syncStage();
  updateNav();
}
function syncStage() {
  const slot = $id('stage-slot'), stage = $id('stage');
  if (!slot || !stage) return;
  const r = slot.getBoundingClientRect();
  Object.assign(stage.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  if (focusOn) applyFocus(false); else recalcLayout();
}
const slotObserver = new ResizeObserver(() => syncStage());
document.body.insertAdjacentHTML('beforeend', STAGE_HTML);
mountShell();

// ---- appearance: applied instantly, nothing is reloaded ----
const DEFAULTS = typeof DEFAULT_APPEARANCE === 'object' && DEFAULT_APPEARANCE || {};
let accent = /^[0-9a-f]{6}$/i.test(params.get('accent') || '') ? '#' + params.get('accent') : (DEFAULTS.accent || null);
function setAccent(hex) {
  accent = hex || null;
  if (accent) document.documentElement.style.setProperty('--accent', accent);
  else document.documentElement.style.removeProperty('--accent');
  document.dispatchEvent(new CustomEvent('demo:appearance'));
}
function setTooltipStyle(v) {
  document.documentElement.dataset.tooltip = v === 'light' ? 'light' : 'dark';
  document.dispatchEvent(new CustomEvent('demo:appearance'));
}
setAccent(accent);
setTooltipStyle(params.get('tooltip') || DEFAULTS.tooltip);

function chapterIndexOf(i) {
  let c = 0;
  for (let k = 0; k < CHAPTERS.length; k++) if (CHAPTERS[k].start <= i) c = k;
  return c;
}

// ---- focus zoom: presenter toggles a smooth zoom onto the step's target region ----
const FOCUS_MAX = 2.5, FOCUS_MIN = 1.3, FOCUS_CENTRE = 1.5, FOCUS_SHARE = 0.45;
function focusRegion() {
  // Union of the step target and its beacons, in capture pixels; null when the step has none
  const step = FLOW.steps[currentStep];
  if (!step || step.appearance === 'MODAL') return null;
  const rects = [step.selector, ...(step.beacons || []).map(b => b.selector)]
    .filter(Boolean).map(sel => getPos(sel, step.node_key)).filter(Boolean);
  if (!rects.length) return null;
  const s = currentScale;
  const x0 = Math.min(...rects.map(r => r.left)) / s, y0 = Math.min(...rects.map(r => r.top)) / s;
  const x1 = Math.max(...rects.map(r => r.left + r.width)) / s, y1 = Math.max(...rects.map(r => r.top + r.height)) / s;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function applyFocus(animate) {
  const step = FLOW.steps[currentStep];
  const vp = VIEWPORTS[step?.node_key] || { width: 1920, height: 945 };
  const stage = $id('stage'), W = stage.clientWidth, H = stage.clientHeight;
  const fit = Math.min(W / vp.width, H / vp.height);
  const r = focusRegion();
  let z, cx, cy;
  if (r) {
    // Target takes about half the stage, leaving room for its narration
    z = Math.min(FOCUS_MAX, FOCUS_SHARE * W / Math.max(1, r.w * fit), FOCUS_SHARE * H / Math.max(1, r.h * fit));
    z = Math.max(FOCUS_MIN, z);
    cx = r.x + r.w / 2; cy = r.y + r.h / 2;
  } else {
    z = FOCUS_CENTRE; cx = vp.width / 2; cy = vp.height / 2;   // no target: gentle zoom on the centre
  }
  return viewAt(z, cx, cy, animate);
}
// Zoom z around the capture point (cx, cy), kept inside the screen; resolves when the movement ends
function viewAt(z, cx, cy, animate) {
  const vp = VIEWPORTS[FLOW.steps[currentStep]?.node_key] || { width: 1920, height: 945 };
  const stage = $id('stage'), W = stage.clientWidth, H = stage.clientHeight;
  const k = Math.min(W / vp.width, H / vp.height) * z;
  const maxX = Math.max(0, (vp.width * k - W) / 2), maxY = Math.max(0, (vp.height * k - H) / 2);
  const px = Math.max(-maxX, Math.min(maxX, -(cx - vp.width / 2) * k));
  const py = Math.max(-maxY, Math.min(maxY, -(cy - vp.height / 2) * k));
  return zoomTo(z, px, py, animate);
}
function zoomTo(z1, x1, y1, animate) {
  cancelAnimationFrame(focusAnim);
  const z0 = zoom, x0 = panX, y0 = panY;
  const ms = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 480 : 0;
  if (!ms) { zoom = z1; panX = x1; panY = y1; document.body.removeAttribute('data-zooming'); recalcLayout(); return Promise.resolve(); }
  document.body.setAttribute('data-zooming', '');
  const t0 = performance.now();
  return new Promise(done => {
    const frame = now => {
      const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      zoom = z0 + (z1 - z0) * e; panX = x0 + (x1 - x0) * e; panY = y0 + (y1 - y0) * e;
      recalcLayout();
      if (t < 1) focusAnim = requestAnimationFrame(frame);
      else { document.body.removeAttribute('data-zooming'); done(); }
    };
    focusAnim = requestAnimationFrame(frame);
  });
}
function setFocus(on, animate = true) {
  focusOn = !!on;
  if (focusOn) applyFocus(animate); else zoomTo(1, 0, 0, animate);
  document.body.toggleAttribute('data-focus', focusOn);
  document.dispatchEvent(new CustomEvent('demo:focus', { detail: { on: focusOn } }));
}

function setNarration(on) {
  narrationOn = !!on;
  document.body.toggleAttribute('data-narration-off', !narrationOn);
  document.dispatchEvent(new CustomEvent('demo:narration', { detail: { on: narrationOn } }));
  position();
}
// Presenter override for step dimming; per-step settings are untouched and return when on
function setDimming(on) {
  dimOn = !!on;
  const step = FLOW.steps[currentStep];
  $id('overlay').querySelector('[data-role="target-highlight"]')?.classList.toggle('spotlight', dimOn && !!step?.settings?.backdrop);
  document.body.toggleAttribute('data-dim-off', !dimOn);
  document.dispatchEvent(new CustomEvent('demo:dimming', { detail: { on: dimOn } }));
}

window.DemoPlayer = {
  steps: FLOW.steps, chapters: CHAPTERS, title: DEMO_TITLE, themes: Object.keys(THEMES),
  get theme() { return themeName; },
  get accent() { return accent; },
  get tooltipStyle() { return document.documentElement.dataset.tooltip; },
  get index() { return currentStep; },
  get focus() { return focusOn; },
  get scale() { return currentScale; },
  get narration() { return narrationOn; },
  get dimming() { return dimOn; },
  get dimmable() { return !!FLOW.steps[currentStep]?.settings?.backdrop; },
  go: i => goToStep(i),
  next: () => goToStep(currentStep + 1),
  prev: () => goToStep(currentStep - 1),
  restart: () => { setFocus(false, false); goToStep(0); },
  setFocus, setNarration, setDimming, setTheme, setAccent, setTooltipStyle,
  chapterIndexOf,
  // Guide templates only: { overlay(step), layout(), click(e, path, doc), prepare(doc, step), preload(idx, load), crossfade, ownView }
  host: o => { HOST = o || null; },
  view: (z, cx, cy, animate) => viewAt(z, cx, cy, animate),
  get viewport() { return VIEWPORTS[FLOW.steps[currentStep]?.node_key] || null; },
  narrationHtml: i => FLOW.steps[i]?.narration?.length ? tiptapToHtml(FLOW.steps[i].narration[0].content) : '',
  relayout: () => syncStage(),
  // Re-render the current step after its data changed (Studio edits); no capture reload
  refresh: () => { renderOverlay(FLOW.steps[currentStep]); updateNav(); if (focusOn) applyFocus(false); },
  get frameDoc() { try { return $id('frame-' + activeFrame).contentDocument; } catch { return null; } },
  get editMode() { return EDIT_MODE; },
  onKey: fn => keyHandlers.push(fn),
  onFrame: fn => frameHooks.push(fn),
  get revealing() { return revealing; },
  // settle signal for checks (factory/check.js): true while a screen loads or fades, targets scroll into view, the view
  // zooms or the late re-placement of the overlay is still due; checks wait until it is false (a timeout is a failure)
  get busy() { return navigating || revealing || !!fade || document.body.hasAttribute('data-zooming') || performance.now() < lateUntil; },
  // Studio: bring a capture element into view the way step entry does (true when found)
  reveal(nvId) { const doc = activeDoc(), el = doc && nvId && deepQuerySelector(doc, '[data-capture-id="' + nvId + '"]'); if (!el) return false; if (!revealElements([el])) position(); return true; },
  scope,
  shortcuts,
};

// ---- init ----
window.addEventListener('DOMContentLoaded', () => {
  syncStage();
  window.addEventListener('resize', syncStage);
  window.addEventListener('keydown', handleKey);
  startDemo();
});

async function startDemo() {
  if (!FLOW.steps.length) return;
  showLoading(true);
  const first = typeof START_STEP === 'number' ? Math.max(0, Math.min(FLOW.steps.length - 1, START_STEP)) : 0;
  const step0 = FLOW.steps[first];
  const loaded = await loadCaptureIntoFrame('a', step0.node_key);
  if (loaded) {
    loadedInFrame.a = step0.node_key;
    showFrame('a');
  }
  showLoading(false);
  currentStep = first;
  recalcLayout();
  renderOverlay(FLOW.steps[first]);
  updateNav();
  preloadAdjacent(first);
  document.dispatchEvent(new CustomEvent('demo:ready'));
}

// ---- navigation ----
async function goToStep(idx) {
  if (navigating) return;
  if (idx < 0 || idx >= FLOW.steps.length) return;
  // Release focus left in the product (e.g. a clicked replica field): keys belong to the presentation again
  if (inCapture(document.activeElement?.contentDocument?.activeElement)) { try { document.activeElement.contentDocument.activeElement.blur?.(); } catch {} document.activeElement.blur?.(); window.focus(); }

  const step    = FLOW.steps[idx];
  const nodeKey = step.node_key;

  // Same capture in active frame → update overlay only
  if (nodeKey === loadedInFrame[activeFrame]) {
    currentStep = idx;
    renderOverlay(step);
    updateNav();
    if (focusOn && !revealing) applyFocus(true);   // same screen: follow the new target (after scrolling, if any)
    preloadAdjacent(idx);
    return;
  }

  // New screen: focus zoom applies to one screen only (a guide template keeps its own view)
  if (!HOST?.ownView) {
    cancelAnimationFrame(focusAnim);
    zoom = 1; panX = 0; panY = 0;
    if (focusOn) setFocus(false, false);
  }

  // Already pre-loaded in inactive frame → instant swap
  const inactiveId = inactive();
  if (loadedInFrame[inactiveId] === nodeKey) {
    swapFrames(step);
    currentStep = idx;
    recalcLayout();
    renderOverlay(step);
    updateNav();
    preloadAdjacent(idx);
    return;
  }

  // Load in inactive frame, then swap
  navigating = true;
  showLoading(true);
  const loaded = await loadCaptureIntoFrame(inactiveId, nodeKey);
  if (loaded) loadedInFrame[inactiveId] = nodeKey;
  swapFrames(step);
  showLoading(false);
  currentStep = idx;
  recalcLayout();
  renderOverlay(step);
  updateNav();
  navigating = false;
  preloadAdjacent(idx);
}

function preloadAdjacent(idx) {
  if (HOST?.preload) return HOST.preload(idx, preloadStep);   // a guide template chooses the step and the moment
  preloadStep(idx + 1);
}
function preloadStep(i) {
  const nextStep = FLOW.steps[i];
  if (!nextStep) return;
  const nextKey   = nextStep.node_key;
  const inactiveId = inactive();
  // Don't preload if already loaded in either frame or if nav is in progress
  if (loadedInFrame[inactiveId] === nextKey) return;
  if (loadedInFrame[activeFrame] === nextKey) return;
  loadCaptureIntoFrame(inactiveId, nextKey).then(ok => {
    if (ok) loadedInFrame[inactiveId] = nextKey;
  });
}

// ---- frame management ----
function inactive() { return activeFrame === 'a' ? 'b' : 'a'; }

// The latest load of a frame wins: a preload still decompressing when the presenter jumps must not replace the
// screen the jump asked for (it would leave the jump waiting for its timeout on the wrong screen).
// The same screen already loading into that frame (a preload) is awaited, not loaded twice.
const frameLoads = { a: 0, b: 0 }, frameLoading = {};
function loadCaptureIntoFrame(frameId, nodeKey) {
  const cur = frameLoading[frameId];
  if (cur && cur.nodeKey === nodeKey) return cur.promise;
  const promise = loadInto(frameId, nodeKey);
  frameLoading[frameId] = { nodeKey, promise };
  promise.then(() => { if (frameLoading[frameId]?.promise === promise) delete frameLoading[frameId]; });
  return promise;
}
async function loadInto(frameId, nodeKey) {
  const b64 = CAPTURES[nodeKey];
  if (!b64) return false;
  const seq = ++frameLoads[frameId];
  const html = await captureHtml(nodeKey);
  if (seq !== frameLoads[frameId]) return false;
  // never replace a screen that is still fading out (guide crossfade)
  if (fade && fade.id === frameId) { await fade.done; if (seq !== frameLoads[frameId] || frameId === activeFrame) return false; }
  const frame = document.getElementById('frame-' + frameId);
  return new Promise(resolve => {
    const bail = setTimeout(() => { frame.onload = null; resolve(false); }, 10000);
    frame.onload = async () => {
      clearTimeout(bail);
      frame.onload = null;
      try { unnestCapture(frame.contentDocument); } catch {}
      try { await frame.contentDocument.fonts.ready; } catch {}
      attachFrameListeners(frame);
      resolve(true);
    };
    frame.srcdoc = html;
  });
}

// Attach interaction listeners from the parent context (allow-same-origin).
// All handlers run in parent scope so they can read/write currentStep, call goToStep(), etc.
let scrollRaf = 0;
function attachFrameListeners(frame) {
  try {
    const doc = frame.contentDocument;
    if (!doc) return;
    neutralizeLinks(doc);
    // Click: prevent link navigation + run demo actions on target elements
    doc.addEventListener('click', onFrameClick, true);
    // Middle-click / context navigation: prevent
    doc.addEventListener('auxclick', e => e.preventDefault(), true);
    // Form submit: prevent
    doc.addEventListener('submit', e => e.preventDefault(), true);
    // Scroll: reposition overlay without rebuilding DOM
    doc.addEventListener('scroll', () => { cancelAnimationFrame(scrollRaf); scrollRaf = requestAnimationFrame(position); }, true);
    // The presenter scrolls or presses during automatic scrolling: they take over
    for (const t of ['wheel', 'touchstart', 'pointerdown', 'keydown']) doc.addEventListener(t, () => cancelReveal(false), { capture: true, passive: true });
    // Pointer down on the product (themes may close their controls; the click itself goes through)
    doc.addEventListener('pointerdown', () => document.dispatchEvent(new Event('demo:productpointer')), true);
    // Pointer activity inside the capture (iframe events don't reach the parent document)
    doc.addEventListener('pointermove', () => document.dispatchEvent(new Event('demo:activity')), true);
    // Keys pressed while the captured screen has focus drive the demo too (text entry excluded)
    doc.addEventListener('keydown', handleKey, true);
    for (const hook of frameHooks) hook(doc, frame);
  } catch {}
}

// Removes original URLs (hidden from the browser status bar) while keeping each link's
// computed cursor. Original URL is kept in data-capture-href. Batched reads/writes avoid
// per-link style recalculation.
function neutralizeLinks(doc) {
  const links = [];
  (function collect(root) {
    for (const el of root.querySelectorAll('a[href], area[href], a[*|href]')) links.push(el);
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) collect(el.shadowRoot);
  })(doc);
  const view = doc.defaultView;
  const cursors = links.map(el => view.getComputedStyle(el).cursor);
  for (const el of links) {
    const url = el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
    el.setAttribute('data-capture-href', url || '');
    el.removeAttribute('href');
    el.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
  }
  links.forEach((el, i) => {
    if (view.getComputedStyle(el).cursor !== cursors[i]) el.style.cursor = cursors[i];
  });
}

// Runs in parent context when user clicks inside the active iframe.
function onFrameClick(e) {
  const path = e.composedPath ? e.composedPath() : [e.target];

  // Always block link navigation
  if (path.some(n => n.tagName === 'A' || n.tagName === 'AREA')) e.preventDefault();
  if (EDIT_MODE) { e.preventDefault(); return; }

  if (navigating) return;
  const step = FLOW.steps[currentStep];
  if (!step) return;

  const frame = document.getElementById('frame-' + activeFrame);
  let doc;
  try { doc = frame && frame.contentDocument; } catch { return; }
  if (!doc) return;
  if (HOST?.click) { e.preventDefault(); HOST.click(e, path, doc); return; }

  // Beacon targets take priority
  for (const beacon of (step.beacons || [])) {
    const nvId = beacon.selector?.nv_id;
    if (!nvId) continue;
    const el = deepQuerySelector(doc, '[data-capture-id="' + nvId + '"]');
    if (el && path.includes(el)) {
      e.preventDefault();
      handleBeaconAction(beacon);
      return;
    }
  }

  // Step anchor click advances demo (not for MODAL — modal has its own buttons)
  if (step.appearance !== 'MODAL' && step.selector?.nv_id) {
    const anchor = deepQuerySelector(doc, '[data-capture-id="' + step.selector.nv_id + '"]');
    if (anchor && path.includes(anchor)) {
      e.preventDefault();
      goToStep(currentStep + 1);
    }
  }
}

function showFrame(frameId) {
  document.getElementById('frame-a').style.display = frameId === 'a' ? 'block' : 'none';
  document.getElementById('frame-b').style.display = frameId === 'b' ? 'block' : 'none';
  activeFrame = frameId;
}

function swapFrames(step) {
  const inactiveId = inactive();
  if (HOST?.crossfade) return crossfade(activeFrame, inactiveId, step);
  document.getElementById('frame-' + activeFrame).style.display = 'none';
  document.getElementById('frame-' + inactiveId).style.display  = 'block';
  activeFrame = inactiveId;
}
// Guide templates: the next screen is prepared out of sight (e.g. scrolled to its target), then fades in over the
// current one, which stays fully visible underneath until the new one is opaque
function crossfade(fromId, toId, step) {
  const from = $id('frame-' + fromId), to = $id('frame-' + toId);
  if (fade) { clearTimeout(fade.timer); fade.resolve(); fade = null; }
  Object.assign(from.style, { zIndex: 1, opacity: 1, transition: 'none' });
  Object.assign(to.style, { display: 'block', zIndex: 2, opacity: 0, transition: 'none' });
  activeFrame = toId;
  try { HOST.prepare?.(to.contentDocument, step); } catch {}
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { from.style.display = 'none'; to.style.opacity = 1; return; }
  void to.offsetWidth;
  Object.assign(to.style, { transition: 'opacity 0.32s cubic-bezier(.4, 0, .2, 1)', opacity: 1 });
  let resolve; const done = new Promise(r => { resolve = r; });
  fade = { id: fromId, done, resolve, timer: setTimeout(() => { from.style.display = 'none'; fade = null; resolve(); }, 340) };
}

// ---- loading indicator ----
function showLoading(on) {
  document.getElementById('loading-indicator').style.display = on ? 'block' : 'none';
}

// ---- layout / scaling ----
function recalcLayout() {
  const step = FLOW.steps[currentStep] || FLOW.steps[0];
  if (!step) return;
  const vp = VIEWPORTS[step.node_key] || { width: 1920, height: 945 };
  const captureW = vp.width;
  const captureH = vp.height;

  const stage = document.getElementById('stage');
  const availW = stage.clientWidth;
  const availH = stage.clientHeight;

  currentScale = Math.min(availW / captureW, availH / captureH) * zoom;
  if (!(currentScale > 0)) currentScale = 0.001;
  const scaledW = Math.round(captureW * currentScale);
  const scaledH = Math.round(captureH * currentScale);

  // Pan is limited so the screen always covers the stage while zoomed
  const maxX = Math.max(0, (scaledW - availW) / 2), maxY = Math.max(0, (scaledH - availH) / 2);
  panX = Math.max(-maxX, Math.min(maxX, panX));
  panY = Math.max(-maxY, Math.min(maxY, panY));

  // Size the wrapper (what flex centers)
  const wrap    = document.getElementById('demo-wrap');
  wrap.style.width  = scaledW + 'px';
  wrap.style.height = scaledH + 'px';
  wrap.style.transform = (panX || panY) ? 'translate(' + panX + 'px,' + panY + 'px)' : '';

  // Size the actual capture-resolution scaler
  const scaler  = document.getElementById('scaler');
  scaler.style.width  = captureW + 'px';
  scaler.style.height = captureH + 'px';
  scaler.style.transform = 'scale(' + currentScale + ')';

  // Size the iframes to full capture resolution
  for (const id of ['a', 'b']) {
    const f = document.getElementById('frame-' + id);
    f.style.width  = captureW + 'px';
    f.style.height = captureH + 'px';
  }

  // Size overlay to match scaled dims
  const overlay = document.getElementById('overlay');
  overlay.style.width  = scaledW + 'px';
  overlay.style.height = scaledH + 'px';

  // Update positions of existing overlay elements (don't rebuild DOM on resize)
  position();
}

// ---- overlay: build DOM (called on step change) ----
function renderOverlay(step) {
  const overlay = document.getElementById('overlay');
  overlay.innerHTML = '';
  if (!step) return;
  if (HOST?.overlay) { HOST.overlay(step); return; }

  const appearance   = step.appearance || 'TOOLTIP';
  const settings     = step.settings   || {};
  const narrationHtml = step.narration?.length > 0
    ? tiptapToHtml(step.narration[0].content) : '';

  // MODAL: backdrop + centered dialog — no live-position tracking needed
  if (appearance === 'MODAL') {
    overlay.appendChild(make('div', 'step-backdrop'));
    if (narrationHtml) {
      const modal = buildModalEl(step, narrationHtml);
      overlay.appendChild(modal);
    }
    position();
    return;
  }

  // TOOLTIP: target highlight placeholder (positioned by position())
  if (appearance === 'TOOLTIP' && step.selector) {
    const hl = make('div', settings.backdrop && dimOn ? 'target-highlight spotlight' : 'target-highlight');
    hl.dataset.role = 'target-highlight';
    overlay.appendChild(hl);
  }

  // Beacons (TOOLTIP + INVISIBLE) — placeholders positioned by position()
  for (let i = 0; i < (step.beacons || []).length; i++) {
    const beacon = step.beacons[i];
    if (beacon.show_highlight) {
      const bhl = make('div', 'beacon-highlight');
      bhl.dataset.role = 'beacon-hl-' + i;
      overlay.appendChild(bhl);
    }
    if (!beacon.hide_beacon) {
      const btn = make('button', 'beacon-btn');
      btn.dataset.role = 'beacon-btn-' + i;
      btn.setAttribute('aria-label', 'Click to continue');
      btn.addEventListener('click', () => handleBeaconAction(beacon));
      overlay.appendChild(btn);
    }
  }

  // TOOLTIP narration placeholder — positioned by position()
  if (appearance === 'TOOLTIP' && narrationHtml) {
    const tip = buildTooltipEl(step, narrationHtml);
    tip.dataset.role = 'tooltip';
    tip.style.visibility = 'hidden'; // hide until position() places it
    overlay.appendChild(tip);
  }

  // Bring the step's targets into view (smooth), then place the overlay on them
  const scrolling = revealStep(step);
  // Set all positions now (live DOM query on initial placement)
  position();
  // Late layout changes in the capture (fonts, images, sticky bars settling) move the target: place once more
  const shown = currentStep;
  lateUntil = performance.now() + 420;
  setTimeout(() => { if (currentStep === shown && overlay.isConnected && !revealing) position(); }, 400);

  // Reveal tooltip after it has been placed (after automatic scrolling has settled)
  const tip = overlay.querySelector('[data-role="tooltip"]');
  if (tip && !scrolling) showTooltip(tip);
}

function showTooltip(tip) {
  tip.style.visibility = '';
  // Its final size may settle later (theme fonts, text wrapping): place it again when the size changes
  let size = tip.offsetWidth + 'x' + tip.offsetHeight;
  new ResizeObserver(() => { const now = tip.offsetWidth + 'x' + tip.offsetHeight; if (now !== size && tip.isConnected) { size = now; position(); } }).observe(tip);
}

// ---- automatic target scrolling ----
// On entering a step, the step's main target (the explanation target, or the click target of a step without
// one) and then its click targets are brought into view: the containers around each are scrolled, innermost
// first and only as far as needed, so the page itself moves only when an inner panel cannot show the target.
// Scrolling is planned on the live layout, then animated from the start positions. The tooltip appears when
// it has settled; the direction pill remains only for targets that cannot be revealed. A click target is not
// revealed when that would push the main target out of view. Re-rendering the same step (Studio edits, theme
// changes) does not scroll again, so manual scrolling is kept.
let revealing = false, revealAnim = 0, revealKey = '', lateUntil = 0;
function stepTargets(step) {
  const ids = [];
  if (step.appearance === 'TOOLTIP' && step.selector?.nv_id) ids.push(step.selector.nv_id);
  for (const b of step.beacons || []) if (b.selector?.nv_id && !ids.includes(b.selector.nv_id)) ids.push(b.selector.nv_id);
  return ids;
}
function revealStep(step) {
  const doc = activeDoc();
  const key = currentStep + '|' + activeFrame + '|' + loadedInFrame[activeFrame] + '|' + stepTargets(step).join(',');
  if (key === revealKey && !revealing) return false;
  revealKey = key;
  if (!doc?.defaultView || step.appearance === 'MODAL') return finishReveal(false);
  const els = stepTargets(step).map(id => deepQuerySelector(doc, '[data-capture-id="' + id + '"]')).filter(Boolean);
  return revealElements(els);
}
// els[0] has priority; returns true when an animation started
function revealElements(els) {
  cancelReveal(true);
  const touched = new Map();
  try {
    const main = els[0];
    if (main) KIT.reveal(main, touched);
    for (const el of els.slice(1)) {
      const before = main ? KIT.visibility(main).ratio : 0, mark = new Map();
      for (const [a] of touched) mark.set(a, { x: a.scrollLeft, y: a.scrollTop });
      const own = new Map();
      if (!KIT.reveal(el, own)) continue;
      if (main && KIT.visibility(main).ratio < Math.min(before, 0.99) - 0.02) {
        for (const [a, p] of own) { const m = mark.get(a) || p; a.scrollLeft = m.x; a.scrollTop = m.y; }
        continue;
      }
      for (const [a, p] of own) if (!touched.has(a)) touched.set(a, p);
    }
  } catch { return finishReveal(false); }
  const moves = [...touched].map(([a, p]) => ({ a, x0: p.x, y0: p.y, x1: a.scrollLeft, y1: a.scrollTop }))
    .filter(m => Math.abs(m.x1 - m.x0) >= 1 || Math.abs(m.y1 - m.y0) >= 1);
  if (!moves.length) return finishReveal(false);
  const dist = Math.max(...moves.map(m => Math.hypot(m.x1 - m.x0, m.y1 - m.y0)));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || dist < 6) return finishReveal(false);
  for (const m of moves) { m.a.scrollLeft = m.x0; m.a.scrollTop = m.y0; }
  revealing = true;
  const ms = Math.min(560, 260 + dist * 0.35), t0 = performance.now();
  const frame = now => {
    const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    for (const m of moves) { m.a.scrollLeft = m.x0 + (m.x1 - m.x0) * e; m.a.scrollTop = m.y0 + (m.y1 - m.y0) * e; }
    if (t < 1) revealAnim = requestAnimationFrame(frame); else finishReveal(true);
  };
  revealAnim = requestAnimationFrame(frame);
  return true;
}
// The presenter scrolls or clicks during the animation: stop there and let them take over
function cancelReveal(silent) {
  if (!revealing) return;
  cancelAnimationFrame(revealAnim);
  if (silent) revealing = false; else finishReveal(true);
}
function finishReveal(animated) {
  const was = revealing;
  revealing = false;
  if (!animated && !was) return false;
  position();
  const tip = $id('overlay').querySelector('[data-role="tooltip"]');
  if (tip && tip.style.visibility === 'hidden') showTooltip(tip);
  if (focusOn) applyFocus(true);
  document.dispatchEvent(new CustomEvent('demo:revealed', { detail: { index: currentStep } }));
  return false;
}

// ---- overlay: position update (called on scroll / resize, no DOM rebuild) ----
// Mirrors V4's position() — queries live element rects and updates overlay element styles.
// Part of the overlay currently visible on stage (differs from the overlay when zoomed/panned)
function visibleRect() {
  const or = $id('overlay').getBoundingClientRect(), sr = $id('stage').getBoundingClientRect();
  // ... and inside the browser window
  const x0 = Math.max(0, sr.left - or.left, -or.left), y0 = Math.max(0, sr.top - or.top, -or.top);
  const x1 = Math.min(or.width, sr.right - or.left, innerWidth - or.left), y1 = Math.min(or.height, sr.bottom - or.top, innerHeight - or.top);
  return { x0, y0, x1, y1 };
}

function position() {
  const step = FLOW.steps[currentStep];
  if (!step) return;
  if (HOST?.overlay) { HOST.layout?.(); return; }
  const overlay = document.getElementById('overlay');
  if (step.appearance === 'MODAL') {
    const v = visibleRect();
    for (const el of overlay.querySelectorAll('.step-modal, .step-backdrop')) {
      Object.assign(el.style, { inset: 'auto', left: v.x0 + 'px', top: v.y0 + 'px', width: (v.x1 - v.x0) + 'px', height: (v.y1 - v.y0) + 'px' });
    }
    return;
  }

  // Update target highlight
  // The target may be scrolled partly or fully out of its panel: draw only its visible part, and when
  // most of it is out of view, fade the step and offer a small "back to step" pill instead.
  const tv = visibleOf(step.selector?.nv_id);
  const anchorV = tv || visibleOf(step.beacons?.[0]?.selector?.nv_id);
  const away = !revealing && anchorV && anchorV.ratio < 0.34 ? anchorV : null;
  overlay.classList.toggle('is-away', !!away);
  updateAwayPill(overlay, away);
  const hl = overlay.querySelector('[data-role="target-highlight"]');
  if (hl) {
    const pos = tv ? (tv.ratio > 0 ? tv.visible : null) : getPos(step.selector, step.node_key);
    if (pos) {
      hl.style.left    = pos.left   + 'px';
      hl.style.top     = pos.top    + 'px';
      hl.style.width   = pos.width  + 'px';
      hl.style.height  = pos.height + 'px';
      hl.style.display = '';
    } else {
      hl.style.display = 'none';
    }
  }

  // Update beacons
  for (let i = 0; i < (step.beacons || []).length; i++) {
    const bv = visibleOf(step.beacons[i].selector?.nv_id);
    const pos = bv ? bv.rect : getPos(step.beacons[i].selector, step.node_key);

    const bhl = overlay.querySelector('[data-role="beacon-hl-' + i + '"]');
    if (bhl) {
      const vpos = bv ? (bv.ratio > 0 ? bv.visible : null) : pos;
      if (vpos) {
        Object.assign(bhl.style, { left: vpos.left + 'px', top: vpos.top + 'px', width: vpos.width + 'px', height: vpos.height + 'px', display: '' });
      } else {
        bhl.style.display = 'none';
      }
    }

    const btn = overlay.querySelector('[data-role="beacon-btn-' + i + '"]');
    if (btn) {
      if (pos) {
        // Beacon centre on the chosen edge of the target (default: centre, as captured)
        const bp = ['top', 'bottom', 'left', 'right'].includes(step.beacons[i].beacon_position) ? step.beacons[i].beacon_position : 'center';   // own field: sources may carry an unrelated position object
        const x = pos.left + (bp === 'left' ? 0 : bp === 'right' ? pos.width : pos.width / 2);
        const y = pos.top + (bp === 'top' ? 0 : bp === 'bottom' ? pos.height : pos.height / 2);
        btn.style.left    = x + 'px';
        btn.style.top     = y + 'px';
        btn.dataset.position = bp;
        // a click cue outside the visible part of its panel would float over other UI
        const c = bv?.clip;
        btn.style.display = c && (x < c.left - 1 || x > c.left + c.width + 1 || y < c.top - 1 || y > c.top + c.height + 1) ? 'none' : '';
      } else {
        btn.style.display = 'none';
      }
    }
  }

  // Update tooltip position (using already-rendered element dimensions)
  const tip = overlay.querySelector('[data-role="tooltip"]');
  if (tip) {
    const pos = tv ? (tv.ratio > 0 ? tv.visible : tv.rect) : getPos(step.selector, step.node_key);
    // Beacons are click cues: the tooltip must not hide them (overlay coordinates, dot + ripple)
    const avoid = [...overlay.querySelectorAll('.beacon-btn')].filter(b => b.style.display !== 'none' && b.style.left)
      .map(b => { const x = parseFloat(b.style.left), y = parseFloat(b.style.top), R = 16; return { l: x - R, t: y - R, r: x + R, b: y + R }; });
    positionTooltip(tip, pos, overlay, avoid);
  }
}

function buildModalEl(step, narrationHtml) {
  const isFirst = currentStep === 0;
  const isLast  = currentStep === FLOW.steps.length - 1;
  const modal   = make('div', 'step-modal');
  modal.innerHTML =
    '<div class="step-modal-box">' +
      stepMetaHtml() +
      '<div class="step-modal-title">' + esc(step.title || '') + '</div>' +
      '<div class="step-modal-body">'  + narrationHtml + '</div>' +
      '<div class="step-modal-footer">' +
        (!isFirst ? '<button class="btn-action secondary btn-modal-prev"><span class="dir-arrow">&#8592;</span> Back</button>' : '') +
        '<button class="btn-action btn-modal-next">' +
          (isFirst ? 'Get started <span class="dir-arrow">&#8594;</span>' : isLast ? 'Finish' : 'Next <span class="dir-arrow">&#8594;</span>') +
        '</button>' +
      '</div>' +
    '</div>';
  modal.querySelector('.btn-modal-next')?.addEventListener('click', () => goToStep(currentStep + 1));
  modal.querySelector('.btn-modal-prev')?.addEventListener('click', () => goToStep(currentStep - 1));
  return modal;
}

// Hidden by core CSS; themes may show it.
function stepMetaHtml() {
  const ch = CHAPTERS[chapterIndexOf(currentStep)];
  return '<div class="step-meta">' +
    '<span class="step-meta-chapter">' + esc(ch ? ch.title : '') + '</span>' +
    '<span class="step-meta-index">' + (currentStep + 1) + ' / ' + FLOW.steps.length + '</span>' +
  '</div>';
}

function buildTooltipEl(step, narrationHtml) {
  const isFirst = currentStep === 0;
  const isLast  = currentStep === FLOW.steps.length - 1;
  const outer   = make('div', 'step-tooltip');
  outer.innerHTML =
    '<div class="step-tooltip-box">' +
      stepMetaHtml() +
      (step.title ? '<div class="step-tooltip-title">' + esc(step.title) + '</div>' : '') +
      '<div class="step-tooltip-body">' + narrationHtml + '</div>' +
      '<div class="step-tooltip-footer">' +
        (!isFirst ? '<button class="btn-action secondary btn-tip-prev"><span class="dir-arrow">&#8592;</span></button>' : '') +
        '<button class="btn-action btn-tip-next">' + (isLast ? 'Finish' : 'Next <span class="dir-arrow">&#8594;</span>') + '</button>' +
      '</div>' +
    '</div>';
  outer.querySelector('.btn-tip-next')?.addEventListener('click', () => goToStep(currentStep + 1));
  outer.querySelector('.btn-tip-prev')?.addEventListener('click', () => goToStep(currentStep - 1));
  return outer;
}

function positionTooltip(el, pos, overlay, avoid = []) {
  // Work in the visible region so tooltips stay on screen while zoomed or panned
  const v  = visibleRect();
  // Measure at the overlay origin: at its previous spot near an edge the box may be squeezed narrower
  // (and taller) than where it will be placed, which would defeat the overlap checks below
  el.style.left = '0px'; el.style.top = '0px';
  const GAP = 12;
  const PAD = 8;
  const X0 = v.x0 + PAD, Y0 = v.y0 + PAD, X1 = v.x1 - PAD, Y1 = v.y1 - PAD;
  // Never taller than the visible area: long narration scrolls inside the tooltip instead of leaving the screen
  el.style.maxHeight = Math.max(120, Y1 - Y0) + 'px';
  el.style.overflowY = el.scrollHeight > el.clientHeight + 1 ? 'auto' : '';
  const TW = el.offsetWidth  || 320;
  const TH = el.offsetHeight || 150;

  const hides = (l, t) => avoid.some(a => l < a.r && l + TW > a.l && t < a.b && t + TH > a.t);
  if (!pos) {
    const cx = Math.max(X0, (v.x0 + v.x1 - TW) / 2), bottom = Math.max(Y0, Y1 - TH);
    const spots = [[cx, bottom], [X0, bottom], [Math.max(X0, X1 - TW), bottom], [cx, Y0]];
    const [l, t] = spots.find(([l, t]) => !hides(l, t)) || spots[0];
    el.style.left = l + 'px';
    el.style.top  = t + 'px';
    el.dataset.placement = 'free';
    return;
  }

  const spaceBelow = v.y1 - (pos.top + pos.height);
  const spaceAbove = pos.top - v.y0;
  const spaceRight = v.x1 - (pos.left + pos.width);
  const spaceLeft  = pos.left - v.x0;

  const below = { side: 'below', left: pos.left, top: pos.top + pos.height + GAP };
  const above = { side: 'above', left: pos.left, top: pos.top - TH - GAP };
  const right = { side: 'right', left: pos.left + pos.width + GAP, top: pos.top };
  const left  = { side: 'left',  left: pos.left - TW - GAP, top: pos.top };

  const vertFirst  = spaceBelow >= spaceAbove ? [below, above] : [above, below];
  const horizFirst = spaceRight >= spaceLeft  ? [right, left]  : [left,  right];
  const order = [...vertFirst, ...horizFirst];

  const fits = c => c.left >= X0 && c.top >= Y0 && c.left + TW <= X1 && c.top + TH <= Y1;
  const clamp = c => ({ ...c, left: Math.max(X0, Math.min(c.left, X1 - TW)), top: Math.max(Y0, Math.min(c.top, Y1 - TH)) });
  // Same placement as always (first fitting side, else 'below' clamped on screen); only when that would
  // hide a beacon, take the next one that does not (also trying the other alignment of each side)
  let best = order.find(fits) || null;
  if (avoid.length && hides(clamp(best || below).left, clamp(best || below).top)) {
    const variants = order.flatMap(c => (c.side === 'below' || c.side === 'above')
      ? [c, { ...c, left: pos.left + pos.width - TW }, { ...c, left: pos.left + (pos.width - TW) / 2 }]
      : [c, { ...c, top: pos.top + pos.height - TH }, { ...c, top: pos.top + (pos.height - TH) / 2 }]);
    best = variants.find(c => fits(c) && !hides(c.left, c.top)) || null;
    if (!best) {
      // Last resort (e.g. a large explained panel containing the beacon): the smallest move from the usual
      // spot that frees the beacon without covering more of the target than the usual spot does
      const over = (l, t) => Math.max(0, Math.min(l + TW, pos.left + pos.width) - Math.max(l, pos.left)) * Math.max(0, Math.min(t + TH, pos.top + pos.height) - Math.max(t, pos.top));
      const home = clamp(order.find(fits) || below), base = over(home.left, home.top);
      let d = Infinity;
      for (let t = Y0; t <= Y1 - TH; t += 8) for (let l = X0; l <= X1 - TW; l += 8) {
        if (hides(l, t)) continue;
        const dd = Math.max(0, over(l, t) - base) * 1000 + Math.hypot(l - home.left, t - home.top);
        if (dd < d) { d = dd; best = { side: 'free', left: l, top: t }; }
      }
      best = best || order.find(fits) || null;
    }
  }
  best = clamp(best || below);
  el.style.left = best.left + 'px';
  el.style.top  = best.top  + 'px';
  el.dataset.placement = best.side;
  // Target centre relative to the tooltip, for theme pointers/arrows
  el.style.setProperty('--target-x', (pos.left + pos.width / 2 - best.left) + 'px');
  el.style.setProperty('--target-y', (pos.top + pos.height / 2 - best.top) + 'px');
}

function handleBeaconAction(beacon) {
  const action = beacon.actions?.[0];
  if (!action) { goToStep(currentStep + 1); return; }
  if (action.type === 'next')        goToStep(currentStep + 1);
  else if (action.type === 'previous') goToStep(currentStep - 1);
  else if (action.type === 'go-to-step') {
    const idx = FLOW.steps.findIndex(s => s.id === action.target_step_id);
    if (idx >= 0) goToStep(idx);
  }
  else if (action.type === 'finish') goToStep(currentStep + 1);
}

// ---- nav bar ----
function updateNav() {
  const step    = FLOW.steps[currentStep] || {};
  const total   = FLOW.steps.length;
  const hideNav = step.settings?.hide_nav;

  if ($id('step-title'))    $id('step-title').textContent = step.title || '';
  if ($id('step-count'))    $id('step-count').textContent = (currentStep + 1) + ' / ' + total;
  if ($id('progress-fill')) $id('progress-fill').style.width = ((currentStep + 1) / total * 100) + '%';
  if ($id('nav-bar'))       $id('nav-bar').style.display = hideNav ? 'none' : '';
  if ($id('btn-prev'))      $id('btn-prev').disabled = (currentStep <= 0);
  if ($id('btn-next'))      $id('btn-next').disabled = (currentStep >= total - 1);

  document.body.dataset.appearance = step.appearance || 'TOOLTIP';
  document.body.toggleAttribute('data-hide-nav', !!hideNav);
  document.body.toggleAttribute('data-first', currentStep === 0);
  document.body.toggleAttribute('data-last', currentStep === total - 1);
  document.dispatchEvent(new CustomEvent('demo:step', { detail: {
    index: currentStep, total, step, chapter: chapterIndexOf(currentStep),
  } }));
}

// ---- coordinate mapping ----

// Traverse shadow roots to find elements hidden from normal querySelector
function deepQuerySelector(root, selector) {
  if (!root) return null;
  try {
    const el = root.querySelector(selector);
    if (el) return el;
    // Traverse shadow roots
    for (const node of root.querySelectorAll('*')) {
      if (node.shadowRoot) {
        const found = deepQuerySelector(node.shadowRoot, selector);
        if (found) return found;
      }
    }
  } catch {}
  return null;
}

// Live DOM query: find the element in the active iframe by data-capture-id,
// return its bounding rect mapped to scaled overlay coordinates.
// Live element of the active capture with its full rect, the part not clipped by any scrolling or
// clipping ancestor (or the capture's edge), and the visible share. Overlay coordinates. null = no live element.
function activeDoc() { try { return document.getElementById('frame-' + activeFrame)?.contentDocument || null; } catch { return null; } }
function visibleOf(nvId) {
  const doc = nvId && activeDoc();
  const el = doc && deepQuerySelector(doc, '[data-capture-id="' + nvId + '"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  const v = KIT.visibility(el), s = currentScale;
  const box = b => ({ left: b.l * s, top: b.t * s, width: Math.max(0, b.r - b.l) * s, height: Math.max(0, b.b - b.t) * s });
  return { el, rect: box(v.rect), visible: box(v.visible), clip: box(v.clip), ratio: v.ratio, dir: v.dir };
}

// Minimal "back to step" pill at the panel edge the target left through.
function updateAwayPill(overlay, away) {
  let pill = overlay.querySelector('.step-away');
  if (!away) { if (pill) pill.hidden = true; return; }
  if (!pill) {
    pill = make('button', 'step-away');
    pill.type = 'button';
    pill.addEventListener('click', () => { const v = visibleOf(FLOW.steps[currentStep]?.selector?.nv_id) || visibleOf(FLOW.steps[currentStep]?.beacons?.[0]?.selector?.nv_id); if (v) revealElements([v.el]); });
    overlay.appendChild(pill);
  }
  const up = away.dir === 'up';
  pill.hidden = false;
  pill.textContent = (up ? '↑ ' : '↓ ') + (currentStep + 1);
  pill.setAttribute('aria-label', 'Back to step ' + (currentStep + 1));
  pill.title = 'Back to step ' + (currentStep + 1);
  const c = away.clip;
  pill.style.left = (c.left + c.width / 2) + 'px';
  pill.style.top = (up ? c.top + 10 : c.top + c.height - 10) + 'px';
  pill.dataset.dir = away.dir;
}

function resolveRect(nvId) {
  if (!nvId) return null;
  const frame = document.getElementById('frame-' + activeFrame);
  if (!frame) return null;
  let doc;
  try { doc = frame.contentDocument; } catch { return null; }
  if (!doc) return null;
  const el = deepQuerySelector(doc, '[data-capture-id="' + nvId + '"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  // r is in iframe viewport space (captureW × captureH); multiply by scale → overlay px
  return {
    left:   r.left   * currentScale,
    top:    r.top    * currentScale,
    width:  r.width  * currentScale,
    height: r.height * currentScale,
  };
}

// Get overlay position for a selector object: live DOM first, static dims fallback.
function getPos(selector, nodeKey) {
  if (selector?.nv_id) {
    const rect = resolveRect(selector.nv_id);
    if (rect) return rect;
  }
  return mapDims(selector?.dimensions, nodeKey);
}

// Static dims fallback: screenshot-space → capture-space → overlay-space
function mapDims(dims, nodeKey) {
  if (!dims) return null;
  const vp = VIEWPORTS[nodeKey];
  if (!vp) return null;
  const sw = dims.screenshot_width  || vp.width;
  const sh = dims.screenshot_height || vp.height;
  return {
    left:   dims.left   * (vp.width  / sw) * currentScale,
    top:    dims.top    * (vp.height / sh) * currentScale,
    width:  dims.width  * (vp.width  / sw) * currentScale,
    height: dims.height * (vp.height / sh) * currentScale,
  };
}

// ---- TipTap → HTML ----
function tiptapToHtml(content) {
  if (!content) return '';
  let doc = content;
  if (typeof doc === 'string') { try { doc = JSON.parse(doc); } catch { return esc(doc); } }
  return serializeNode(doc);
}

function serializeNode(n) {
  if (!n) return '';
  const inner = () => (n.content || []).map(serializeNode).join('');
  if (n.type === 'doc')         return inner();
  if (n.type === 'paragraph')   { const t = inner(); return t ? '<p>' + t + '</p>' : ''; }
  if (n.type === 'hardBreak')   return '<br>';
  if (n.type === 'bulletList')  return '<ul>'  + inner() + '</ul>';
  if (n.type === 'orderedList') return '<ol>'  + inner() + '</ol>';
  if (n.type === 'listItem')    return '<li>'  + inner() + '</li>';
  if (n.type === 'blockquote')  return '<blockquote>' + inner() + '</blockquote>';
  if (n.type === 'heading') {
    const lvl = n.attrs?.level || 2;
    return '<h' + lvl + '>' + inner() + '</h' + lvl + '>';
  }
  if (n.type === 'text') {
    let t = esc(n.text || '');
    for (const m of (n.marks || [])) {
      if (m.type === 'bold')      t = '<strong>' + t + '</strong>';
      if (m.type === 'italic')    t = '<em>'     + t + '</em>';
      if (m.type === 'underline') t = '<u>'      + t + '</u>';
      if (m.type === 'strike')    t = '<s>'      + t + '</s>';
      if (m.type === 'link') {
        const href = esc(m.attrs?.href || '#');
        t = '<a href="' + href + '" target="_blank" rel="noopener">' + t + '</a>';
      }
    }
    return t;
  }
  return inner();
}

// ---- decompression ----
async function decompressB64(b64) {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const ds    = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  writer.write(bytes); writer.close();
  const chunks = [];
  const reader = ds.readable.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out   = new Uint8Array(total);
  let off     = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return new TextDecoder().decode(out);
}

// ---- helpers ----
function make(tag, cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  return el;
}

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

})();
`;

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

module.exports = { loadInputs, loadThemes, buildDemo, buildDemoHtml, editsFileOf, CSS, PLAYER_JS, CONTROLS_CSS, CONTROLS_JS, STAGE_HTML };
if (require.main === module) main().catch(err => { console.error(err); process.exit(1); });
