#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — Shared Asset Library Manager
 *
 * Extracts recoverable assets from reference HTML files and populates a
 * shared library for reuse across HAR imports.  Assets that were browser-
 * cached before a recording can often be recovered from earlier POC builds
 * that inlined them.
 *
 * Usage:
 *   node factory/capture/navattic/recover-assets.js populate \
 *     --scan <reference-html-file> \
 *     --captures <captures-dir>  [--output <library-dir>]
 *
 *   node factory/capture/navattic/recover-assets.js harvest --har <file.har|folder> [--recording recordings/demos/<id>] [--apply]
 *
 *   node factory/capture/navattic/recover-assets.js list [--output <library-dir>]
 *
 * Example:
 *   node factory/capture/navattic/recover-assets.js populate \
 *     --scan archive/2026-12-05/handover/technical-references/infa-advanced-demo-studio-v4.html \
 *     --captures recordings/demos/ref-advanced-34step/_internal/captures
 */

const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');
const zlib   = require('zlib');

const DEFAULT_LIBRARY = path.resolve(__dirname, 'asset-library');

function sha256hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function die(msg)  { console.error('ERROR:', msg); process.exit(1); }
function log(msg)  { console.log(msg); }
function warn(msg) { console.warn('WARN:', msg); }

// ---------------------------------------------------------------------------
// CLI parsing
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const [, , command, ...rest] = argv;
  if (!command || command === '--help' || command === '-h') usage();
  const args = { command, output: DEFAULT_LIBRARY };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--scan')     args.scan     = rest[i + 1];
    if (rest[i] === '--captures') args.captures = rest[i + 1];
    if (rest[i] === '--output')   args.output   = path.resolve(rest[i + 1]);
    if (rest[i] === '--recording') args.recording = rest[i + 1];
    if (rest[i] === '--har')      args.har      = rest[i + 1];
    if (rest[i] === '--apply')    args.apply    = true;
  }
  return args;
}

function usage() {
  console.log([
    'Usage:',
    '  node factory/capture/navattic/recover-assets.js populate \\',
    '    --scan <reference-html-file> \\',
    '    --captures <captures-dir>  [--output <library-dir>]',
    '',
    '  node factory/capture/navattic/recover-assets.js harvest --har <file.har|folder> [--recording recordings/demos/<id>] [--apply]',
    '    (assets a recording reports as unresolved, taken from another Navattic HAR of the same demo)',
    '',
    '  node factory/capture/navattic/recover-assets.js list [--output <library-dir>]',
  ].join('\n'));
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Library I/O
// ---------------------------------------------------------------------------

function loadIndex(libraryDir) {
  const indexFile = path.join(libraryDir, 'index.json');
  if (!fs.existsSync(indexFile)) return { schema_version: '1', entries: [], unrecoverable: [] };
  return JSON.parse(fs.readFileSync(indexFile, 'utf8'));
}

function saveIndex(libraryDir, index) {
  fs.mkdirSync(path.join(libraryDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(libraryDir, 'index.json'), JSON.stringify(index, null, 2), 'utf8');
}

// ---------------------------------------------------------------------------
// V4 HTML decompressor: extracts per-screen HTML strings
// V4 stores capture HTML as gzip+base64 JSON: const data={screens:{...}}
// ---------------------------------------------------------------------------

function extractV4Screens(htmlText) {
  const idx = htmlText.indexOf('const data=');
  if (idx < 0) return null;

  // Parse the JSON object that follows `const data=`
  const start = idx + 'const data='.length;
  let depth = 0, i = start, inStr = false, escape = false;
  while (i < htmlText.length) {
    const c = htmlText[i];
    if (escape)                          { escape = false; }
    else if (c === '\\' && inStr)        { escape = true; }
    else if (c === '"' && !escape)       { inStr = !inStr; }
    else if (!inStr) {
      if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) break; }
    }
    i++;
  }

  let data;
  try { data = JSON.parse(htmlText.slice(start, i + 1)); } catch { return null; }

  const screens = data?.screens;
  if (!screens || typeof screens !== 'object') return null;

  const result = new Map(); // screenKey → html string
  for (const [key, screen] of Object.entries(screens)) {
    if (!screen.data) continue;
    try {
      const bin  = Buffer.from(screen.data, 'base64');
      const html = zlib.gunzipSync(bin).toString('utf8');
      result.set(key, html);
    } catch {
      warn(`Failed to decompress screen ${key}`);
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// SVG symbol extraction from decompressed screen HTML
// Handles both V4 naming conventions:
//   cap-recovered-N  (newer V4 screens)
//   cap-symbol-N     (older/V3-style screens)
// Returns Map: nodeId (string) → { attrs, inner }
// ---------------------------------------------------------------------------

function extractCaptureSymbols(screenHtml) {
  const symbols = new Map();
  const re = /<symbol\s+((?:[^>]*?)id="cap-(?:recovered|symbol)-(\d+)"[^>]*)>([\s\S]*?)<\/symbol>/g;
  let m;
  while ((m = re.exec(screenHtml)) !== null) {
    const attrs  = m[1].trim();
    const nodeId = m[2];
    const inner  = m[3];
    if (!symbols.has(nodeId)) {
      symbols.set(nodeId, { attrs, inner });
    }
  }
  return symbols;
}

// ---------------------------------------------------------------------------
// Capture DOM walker: maps nv_id → { origSymId, spriteUrl }
// Looks for <use> elements whose href contains a live sprite URL with fragment
// ---------------------------------------------------------------------------

const SPRITE_HOST_RE = /c\.navattic\.com\/nv_static\//;

function buildNvIdToSpriteMap(captureJson, hashToUrl) {
  // Returns Map: nv_id string → { origSymId, spriteUrl }
  // hashToUrl: Map<libraryHash, originalSpriteUrl> — for already-inlined asset: refs
  const mapping = new Map();
  walkForUse(captureJson.dom, mapping, hashToUrl || new Map());
  return mapping;
}

function walkForUse(node, mapping, hashToUrl) {
  if (!node) return;
  if (node.type === 2 && node.tag === 'use') {
    const attrs = node.attrs || {};
    const nv_id = String(node.id);
    for (const attr of ['href', 'xlink:href']) {
      const v = attrs[attr] || '';
      if (SPRITE_HOST_RE.test(v) && v.includes('#')) {
        // Live URL — capture normalized before library was populated
        const hashIdx   = v.indexOf('#');
        const spriteUrl = v.slice(0, hashIdx);
        const origSymId = v.slice(hashIdx + 1);
        if (origSymId && !mapping.has(nv_id)) {
          mapping.set(nv_id, { origSymId, spriteUrl });
        }
      } else if (v.startsWith('asset:') && v.includes('#')) {
        // Resolved asset: ref — capture rebuilt after library was populated
        // Reverse-lookup original sprite URL from library hash index
        const rest      = v.slice(6);
        const sep       = rest.indexOf('#');
        const hash      = rest.slice(0, sep);
        const origSymId = rest.slice(sep + 1);
        const spriteUrl = hashToUrl.get(hash);
        if (spriteUrl && origSymId && !mapping.has(nv_id)) {
          mapping.set(nv_id, { origSymId, spriteUrl });
        }
      }
    }
  }
  for (const child of (node.children || [])) walkForUse(child, mapping, hashToUrl);
}

// ---------------------------------------------------------------------------
// Sprite reconstruction
// Cross-references V4 inlined symbols with capture nv_id → sprite mappings.
// Returns Array of { svgText, spriteUrl, symbolIds } — one per distinct sprite.
// ---------------------------------------------------------------------------

function reconstructSprites(screenSymbols, capturesDir, libraryDir) {
  // Build reverse hash → sprite URL map from existing library entries
  // so we can resolve already-inlined asset: refs in rebuilt captures
  const hashToUrl = new Map();
  const existingIndex = loadIndex(libraryDir);
  for (const entry of (existingIndex.entries || [])) {
    hashToUrl.set(entry.hash, entry.url);
  }

  // Group symbols by sprite URL: spriteUrl → Map<origSymId, {attrs, inner}>
  const spriteGroups = new Map();

  for (const [screenKey, symbols] of screenSymbols) {
    if (symbols.size === 0) continue;

    const capFile = path.join(capturesDir, `${screenKey}.json`);
    if (!fs.existsSync(capFile)) {
      warn(`Capture not found for screen ${screenKey} — skipping`);
      continue;
    }

    let cap;
    try { cap = JSON.parse(fs.readFileSync(capFile, 'utf8')); } catch {
      warn(`Failed to parse capture ${screenKey}`);
      continue;
    }

    const nvIdMap = buildNvIdToSpriteMap(cap, hashToUrl);

    for (const [nodeId, { attrs, inner }] of symbols) {
      const ref = nvIdMap.get(nodeId);
      if (!ref) {
        warn(`No sprite mapping for nv_id=${nodeId} in screen ${screenKey}`);
        continue;
      }
      const { origSymId, spriteUrl } = ref;
      if (!spriteGroups.has(spriteUrl)) spriteGroups.set(spriteUrl, new Map());
      const group = spriteGroups.get(spriteUrl);
      if (!group.has(origSymId)) {
        // Rewrite id attribute from cap-{recovered|symbol}-N to original symbol id
        const cleanAttrs = attrs.replace(/\bid="cap-(?:recovered|symbol)-\d+"/, `id="${origSymId}"`);
        group.set(origSymId, { attrs: cleanAttrs, inner });
      }
    }
  }

  if (spriteGroups.size === 0) return [];

  return Array.from(spriteGroups.entries()).map(([spriteUrl, symbolDefs]) => {
    const symbolHtml = Array.from(symbolDefs.entries())
      .map(([, { attrs, inner }]) => `  <symbol ${attrs}>${inner}</symbol>`)
      .join('\n');
    const svgText = `<svg xmlns="http://www.w3.org/2000/svg">\n${symbolHtml}\n</svg>`;
    return { svgText, spriteUrl, symbolIds: Array.from(symbolDefs.keys()) };
  });
}

// ---------------------------------------------------------------------------
// Populate command
// ---------------------------------------------------------------------------

async function cmdPopulate(args) {
  if (!args.scan)     die('--scan <html-file> is required for populate');
  if (!args.captures) die('--captures <dir> is required for populate');

  const htmlFile    = path.resolve(args.scan);
  const capturesDir = path.resolve(args.captures);

  if (!fs.existsSync(htmlFile))    die(`File not found: ${htmlFile}`);
  if (!fs.existsSync(capturesDir)) die(`Captures dir not found: ${capturesDir}`);

  log(`Scanning: ${path.basename(htmlFile)}`);
  log(`Captures: ${capturesDir}`);
  log(`Library:  ${args.output}`);
  log('');

  const html = fs.readFileSync(htmlFile, 'utf8');
  log(`File size: ${(html.length / 1e6).toFixed(1)} MB`);

  // Try V4-style (gzip+base64 screens)
  const screens = extractV4Screens(html);
  if (screens) {
    log(`Detected V4-style HTML with ${screens.size} compressed screens`);
    await processV4Screens(screens, capturesDir, args.output, path.basename(htmlFile));
  } else {
    // For V3-style (cap-symbol-N) or other formats, check for inline data: URIs
    log('No V4-style compressed screens found — scanning for inline data: URIs');
    await processInlineAssets(html, args.output);
  }
}

async function processV4Screens(screens, capturesDir, libraryDir, scanFileName) {
  // 1. Extract all inlined symbols (cap-recovered-N and cap-symbol-N) from all screens
  const screenSymbols = new Map(); // screenKey → Map<nodeId, {attrs, inner}>
  for (const [key, html] of screens) {
    const symbols = extractCaptureSymbols(html);
    if (symbols.size > 0) {
      screenSymbols.set(key, symbols);
    }
  }

  log(`Screens with inlined symbols: ${screenSymbols.size}`);
  let totalSymbols = 0;
  for (const [, m] of screenSymbols) totalSymbols += m.size;
  log(`Total symbol instances: ${totalSymbols}`);

  if (screenSymbols.size === 0) {
    log('No recoverable SVG sprite symbols found in this HTML file.');
    return;
  }

  // 2. Reconstruct sprites (one per distinct sprite URL)
  log('\nReconstructing SVG sprites...');
  const sprites = reconstructSprites(screenSymbols, capturesDir, libraryDir);
  if (sprites.length === 0) {
    warn('Could not reconstruct any sprites — no nv_id → symbol ID mappings found in captures');
    return;
  }

  // 3. Store each sprite in library
  const index = loadIndex(libraryDir);
  const assetDir = path.join(libraryDir, 'assets');
  fs.mkdirSync(assetDir, { recursive: true });

  for (const { svgText, spriteUrl, symbolIds } of sprites) {
    log(`\n  Sprite: ${spriteUrl.split('/').pop().slice(0, 16)}...`);
    log(`  Symbols: ${symbolIds.length} → ${symbolIds.join(', ')}`);

    const hash      = sha256hex(Buffer.from(svgText, 'utf8'));
    const assetPath = path.join(assetDir, `${hash}.svg`);
    fs.writeFileSync(assetPath, svgText, 'utf8');
    log(`  Stored: ${path.relative(process.cwd(), assetPath)}`);

    index.entries = (index.entries || []).filter(e => e.url !== spriteUrl);
    index.entries.push({
      url:               spriteUrl,
      hash,
      mime_type:         'image/svg+xml',
      ext:               'svg',
      source:            `recovered-from:${scanFileName}`,
      notes:             `SVG sprite reconstructed from ${symbolIds.length} inlined symbols`,
      recovered_symbols: symbolIds,
      recovered_at:      new Date().toISOString(),
    });
  }

  saveIndex(libraryDir, index);
  log(`\nLibrary index updated: ${sprites.length} sprite(s) stored`);
  log('');
  log('Unrecoverable assets (absent from all available references):');
  log('  revicons        — icon font; re-record with cache disabled (incognito + DevTools > Disable cache)');
  log('  RwWidgets       — Informatica widget font; same fix');
  log('  agGridAlpine    — AG Grid font; same fix');
  log('  cross-circle    — symbol not inlined in V4; same fix');
  log('  cross-circle-solid — symbol not inlined in V4; same fix');
}

async function processInlineAssets(html, libraryDir) {
  // Scan for inline data: URIs in @font-face blocks (future recovery path)
  const fontMatches = [...html.matchAll(/@font-face\s*\{[^}]*src:\s*url\("?(data:[^")]+)"?/g)];
  log(`Inline @font-face data: URIs found: ${fontMatches.length}`);
  if (fontMatches.length > 0) {
    log('  (font recovery from inline data: URIs not yet implemented)');
  }
}

// ---------------------------------------------------------------------------
// List command
// ---------------------------------------------------------------------------

function cmdList(args) {
  const index = loadIndex(args.output);
  const entries = index.entries || [];
  log(`Library: ${args.output}`);
  log(`Entries: ${entries.length}`);
  if (entries.length === 0) {
    log('  (empty)');
    return;
  }
  for (const e of entries) {
    log(`\n  URL:     ${e.url}`);
    log(`  Hash:    ${e.hash.slice(0, 16)}...`);
    log(`  Type:    ${e.mime_type} (${e.ext})`);
    log(`  Source:  ${e.source}`);
    if (e.recovered_symbols) {
      log(`  Symbols: ${e.recovered_symbols.join(', ')}`);
    }
    log(`  Notes:   ${e.notes}`);
  }
  const unrecoverable = index.unrecoverable || [];
  if (unrecoverable.length > 0) {
    log('\nKnown unrecoverable:');
    for (const u of unrecoverable) {
      log(`  ${u.name}: ${u.reason}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Harvest command: fill the library from additional Navattic HAR files.
// Assets the browser served from its cache while a demo was recorded are missing from that HAR.
// A second HAR of the same Navattic demo (DevTools "Disable cache" on, opened through the affected
// screens) contains them. Only nv_static assets that some recording reports as unresolved are stored,
// keyed by their exact nv_static URL (validation: exact — same URL, body taken verbatim from the HAR).
//
//   node factory/capture/navattic/recover-assets.js harvest --har <file.har|folder> [--recording recordings/demos/<id>] [--apply]
// ---------------------------------------------------------------------------

const NV_STATIC = /^(https?:\/\/)(?:c|app)\.navattic\.com\/nv_static\//;
const EXT = { 'image/svg+xml': 'svg', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp',
  'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'font/woff2': 'woff2', 'font/woff': 'woff', 'text/css': 'css' };

function cmdHarvest(args) {
  if (!args.har) die('harvest --har <file.har|folder> [--recording recordings/demos/<id>] [--apply]');
  const PATHS = require('../../platform/paths.js'), dirs = d => fs.existsSync(d) ? fs.readdirSync(d).filter(x => !x.startsWith('.')).map(x => path.join(d, x)) : [];
  const recs = args.recording ? [path.resolve(args.recording)] : PATHS.KINDS.flatMap(k => dirs(PATHS.recordings(k)));
  const wanted = new Map(); // canonical url → recordings
  for (const r of recs) {
    const f = PATHS.internal(r, 'import-report.json');
    if (!fs.existsSync(f)) continue;
    for (const u of JSON.parse(fs.readFileSync(f, 'utf8')).unresolved_assets || [])
      if (u.url) (wanted.get(u.url) || wanted.set(u.url, []).get(u.url)).push(path.basename(r));
  }
  const hars = fs.statSync(args.har).isDirectory()
    ? fs.readdirSync(args.har).filter(f => /\.har(\.gz)?$/i.test(f)).map(f => path.join(args.har, f)) : [args.har];
  const found = new Map();
  for (const h of hars) {
    const raw = fs.readFileSync(h);   // original recordings are stored as .har.gz
    for (const e of JSON.parse((/\.gz$/i.test(h) ? require('zlib').gunzipSync(raw) : raw).toString('utf8')).log.entries) {
      if (!NV_STATIC.test(e.request.url) || e.response.status !== 200) continue;
      const url = e.request.url.split(/[?#]/)[0].replace(NV_STATIC, '$1c.navattic.com/nv_static/');
      const c = e.response.content || {};
      if (!wanted.has(url) || found.has(url) || !c.text) continue;
      const buf = Buffer.from(c.text, c.encoding === 'base64' ? 'base64' : 'utf8');
      if (buf.length) found.set(url, { buf, mime: (c.mimeType || '').split(';')[0].trim(), har: path.basename(h) });
    }
  }
  log(`Unresolved in recordings: ${wanted.size}. Found in HAR: ${found.size}.`);
  for (const [url, a] of found) log(`  ${url.slice(-28)}  ${a.mime} ${a.buf.length} B  (${wanted.get(url).join(', ')})`);
  if (!args.apply) { log(found.size ? 'Dry run: add --apply to store them, then re-import the recordings listed.' : 'Nothing to store.'); return; }
  const index = loadIndex(args.output);
  const have = new Set(index.entries.map(e => e.url));
  fs.mkdirSync(path.join(args.output, 'assets'), { recursive: true });
  let n = 0;
  for (const [url, a] of found) {
    if (have.has(url)) continue;
    const hash = sha256hex(a.buf), ext = EXT[a.mime] || 'bin';
    fs.writeFileSync(path.join(args.output, 'assets', `${hash}.${ext}`), a.buf);
    index.entries.push({ url, hash, mime_type: a.mime, ext, source: `har:${a.har}`, validation: 'exact', recovered_at: new Date().toISOString() });
    n++;
  }
  saveIndex(args.output, index);
  log(`Stored ${n} asset(s) in ${path.relative(process.cwd(), args.output)}. Re-import the recordings listed to use them.`);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

(async () => {
  const args = parseArgs(process.argv);
  if (args.command === 'populate') {
    await cmdPopulate(args);
  } else if (args.command === 'harvest') {
    cmdHarvest(args);
  } else if (args.command === 'list') {
    cmdList(args);
  } else {
    die(`Unknown command: ${args.command}. Use 'populate', 'harvest' or 'list'.`);
  }
})().catch(err => { console.error(err); process.exit(1); });
