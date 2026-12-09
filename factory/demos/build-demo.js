#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — Interactive Demo Builder
 *
 * Packages normalized captures + flow (+ the demo's saved Studio edits) into one self-contained,
 * offline demo.html: player, all themes and the screens the story uses; no editor code, no external files.
 *
 * Usage:
 *   node factory/demos/build-demo.js --input <a demo folder: library/references/demos/<id> | experiences/<context>/demos/<id>>   rebuild <input>/demo.html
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
const PACK = require('../platform/pack.js');
const { loadThemes, buildDemo, buildDemoHtml, CSS, PLAYER_JS, CONTROLS_CSS, CONTROLS_JS, STAGE_HTML } = require('../runtime/player/core.js');
const { loadInputs, editsFileOf } = require('../runtime/inputs.js');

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

async function main() {
  const args   = parseArgs(process.argv);
  const refDir = path.resolve(args.input);
  log(`Building demo from: ${refDir}`);
  let { flow, captureData, captureViewports, chapters, chaptersFile, missing } = loadInputs(refDir, args.chapters);
  log(`Flow steps: ${flow.steps.length}${missing ? `, ${missing} captures missing` : ''}`);
  const DemoEdits = require('../runtime/edits.js');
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
  // Shared assets stored once (byte-identical screens; see platform/pack.js), only for the screens this story uses
  const used = new Set(flow.steps.map(s => s.node_key));
  const t0 = Date.now(), packed = PACK.pack(Object.fromEntries(Object.entries(captureData).filter(([k]) => used.has(k))));
  log(`Shared assets: ${Object.keys(packed.parts).length} parts for ${packed.stats.screens} screens (${packed.stats.cached} cached) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  let built;
  try {
    built = buildDemo(title, flow, packed.captures, captureViewports, themes, defaultTheme, chapters,
      { accent: appearance?.accent || null, tooltip: appearance?.tooltip || null }, { demoId: flow.id, editsRevision: revision }, packed);
  } catch (e) { die(e.message); }

  fs.writeFileSync(outPath, built.html, 'utf8');
  try { require('../library/manifest.js').write(path.dirname(outPath)); } catch (e) { console.warn('manifest.json not written: ' + e.message); }   // Phase 2A-4: item manifest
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
// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

if (require.main === module) main().catch(err => { console.error(err); process.exit(1); });
