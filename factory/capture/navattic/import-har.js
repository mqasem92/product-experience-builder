#!/usr/bin/env node
'use strict';
const PATHS = require('../../platform/paths.js');

/**
 * Product Experience Builder — HAR Capture Importer (M01)
 *
 * Usage:
 *   node factory/capture/navattic/import-har.js --input <path-to.har|path-to.zip|folder-of-hars> --output <dir> [--id <reference-id>]
 *          [--authorization "<the user's authorization statement>"]   recorded as provenance in captures-manifest.json
 *
 * The Navattic HAR capture provider: reads Navattic's recording format and writes the normalized recording
 * (docs/contracts/recording.md), validated by factory/capture/recording.js; previews come from factory/capture/preview.js.
 *
 * Outputs under <output>/<id>/_internal/:
 *   captures-manifest.json   top-level index (schema v1)
 *   captures/<nodekey>.json  normalized snapshot per unique nodeKey (schema v1)
 *   assets/<sha256>.<ext>    binary asset files
 *   flow.json                ordered steps, PII-stripped (schema v1)
 *   import-report.json       diagnostics and counts (schema v1)
 *   previews/<nodekey>.html  standalone offline preview HTML per capture
 */

const fs   = require('fs');
const NESTING = require('../nesting.js');
const { buildPreviewHTML, normalizeAssetUrl, fixCSSMojibake, extractSvgSymbols, VOID_ELEMENTS } = require('../preview.js');   // provider-independent preview writer
const path = require('path');
const crypto = require('crypto');
const zlib   = require('zlib');
const { execFileSync } = require('child_process');
const os = require('os');

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--input')  args.input  = argv[i + 1];
    if (argv[i] === '--output') args.output = argv[i + 1];
    if (argv[i] === '--id')     args.id     = argv[i + 1];
    if (argv[i] === '--authorization') args.authorization = argv[i + 1];   // the user's authorization statement (provenance)
  }
  if (!args.input)  die('--input <har-or-zip> is required');
  if (!args.output) die('--output <dir> is required');
  if (!fs.existsSync(args.input)) die(`Input not found: ${args.input}`);
  return args;
}

function die(msg) { console.error('ERROR:', msg); process.exit(1); }
function warn(msg) { console.warn('WARN:', msg); }
function log(msg)  { console.log(msg); }

// ---------------------------------------------------------------------------
// SHA-256
// ---------------------------------------------------------------------------

function sha256hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

// ---------------------------------------------------------------------------
// HAR loading — accepts .har path; returns entries[]
// ---------------------------------------------------------------------------

// Original recordings are stored losslessly compressed (x.har.gz, see factory.js); they are read transparently, and
// their name and fingerprint are those of the uncompressed HAR, so a re-import matches the first import.
const isHar = f => /\.har(\.gz)?$/i.test(f);
const harName = f => f.replace(/\.gz$/i, '');
const readHar = p => { const b = fs.readFileSync(p); return /\.gz$/i.test(p) ? zlib.gunzipSync(b) : b; };

function loadHARFile(harPath) {
  log(`Parsing HAR: ${path.basename(harPath)} (${(fs.statSync(harPath).size / 1e6).toFixed(1)} MB)`);
  const text = readHar(harPath).toString('utf8');
  const har  = JSON.parse(text);
  return har.log.entries;
}

// ---------------------------------------------------------------------------
// ZIP loading — extracts to temp dir, processes each .har inside
// ---------------------------------------------------------------------------

function loadZIPFile(zipPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'infa-import-'));
  log(`Extracting ZIP to ${tmpDir} ...`);
  // macOS: unzip (as before); Windows: its own tar.exe (bsdtar reads ZIP), see factory/platform/os.js
  const OS = require('../../platform/os.js');
  if (OS.IS_WIN) execFileSync(OS.tar(), ['-xf', zipPath, '-C', tmpDir]);
  else execFileSync('unzip', ['-q', zipPath, '-d', tmpDir]);
  const harFiles = fs.readdirSync(tmpDir).filter(isHar);
  if (!harFiles.length) die('ZIP contains no .har files');
  log(`Found ${harFiles.length} HAR file(s) in ZIP: ${harFiles.join(', ')}`);
  const allEntries = [];
  for (const harFile of harFiles) {
    const entries = loadHARFile(path.join(tmpDir, harFile));
    for (const e of entries) e._sourceFile = harName(harFile);
    allEntries.push(...entries);
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  return allEntries;
}

// ---------------------------------------------------------------------------
// Entry classification
// ---------------------------------------------------------------------------

const SNAPSHOT_URL_RE = /c\.navattic\.com\/api\/(nk_[a-z0-9]+)/i;
const NONSTATIC_API   = /app\.navattic\.com\/api/;
const NONSTATIC_AUTH  = /app\.navattic\.com\/api\/auth/;
// Navattic serves the same nv_static path from c.navattic.com (player) and app.navattic.com (editor/preview);
// captures always reference c.navattic.com, so app.navattic.com bodies are filed under the c.navattic.com URL.
const STATIC_ASSET    = /(?:^https?:\/\/)(?:c|app)\.navattic\.com\/(nv_static|image-resize)\//;
const canonicalAssetUrl = url => url.replace(/^(https?:\/\/)app\.navattic\.com\/(nv_static|image-resize)\//, '$1c.navattic.com/$2/');
const INGEST_ANALYTICS = /navattic\.com\/(ingest|analytics|telemetry)/;

function classifyEntry(entry) {
  const url = entry.request.url;
  const m = url.match(SNAPSHOT_URL_RE);
  if (m) return { kind: 'snapshot', nodeKey: m[1] };
  if (NONSTATIC_AUTH.test(url)) return { kind: 'pii-discard' };
  if (INGEST_ANALYTICS.test(url)) return { kind: 'discard' };
  if (NONSTATIC_API.test(url)) return { kind: 'api' };
  if (STATIC_ASSET.test(url)) return { kind: 'asset' };
  return { kind: 'other' };
}

// ---------------------------------------------------------------------------
// Response body decoding
// ---------------------------------------------------------------------------

function decodeBody(entry) {
  const content = entry.response.content;
  if (!content || !content.text) return null;
  const encoding = content.encoding || '';
  if (encoding === 'base64') {
    return Buffer.from(content.text, 'base64');
  }
  return Buffer.from(content.text, 'utf8');
}

function decodeBodyText(entry) {
  const buf = decodeBody(entry);
  if (!buf) return null;
  return buf.toString('utf8');
}

function decodeBodyJSON(entry) {
  const text = decodeBodyText(entry);
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

// ---------------------------------------------------------------------------
// Snapshot extraction  (c.navattic.com/api/nk_xxx)
// Best response: status 200, largest body, deduped by nodeKey+contentHash
// ---------------------------------------------------------------------------

function extractSnapshots(entries) {
  // nodeKey → { body: Buffer, text: string, parsed: object, url: string }
  const best = new Map();

  for (const entry of entries) {
    const { kind, nodeKey } = classifyEntry(entry);
    if (kind !== 'snapshot') continue;
    if (entry.response.status !== 200) continue;

    const bodyBuf = decodeBody(entry);
    if (!bodyBuf || bodyBuf.length < 10) continue;

    // Prefer the larger complete body for the same nodeKey
    const existing = best.get(nodeKey);
    if (existing && existing.bodyBuf.length >= bodyBuf.length) continue;

    let parsed = null;
    try { parsed = JSON.parse(bodyBuf.toString('utf8')); } catch { continue; }
    if (!parsed || typeof parsed !== 'object') continue;

    best.set(nodeKey, { bodyBuf, parsed, url: entry.request.url });
  }

  log(`Snapshots: ${best.size} unique nodeKeys`);
  return best;
}

// ---------------------------------------------------------------------------
// Captures inventory  (app.navattic.com/api → data.captures)
// ---------------------------------------------------------------------------

function extractCaptures(entries) {
  for (const entry of entries) {
    const { kind } = classifyEntry(entry);
    if (kind !== 'api') continue;
    const json = decodeBodyJSON(entry);
    if (!json) continue;
    const captures = json?.data?.captures;
    if (Array.isArray(captures) && captures.length > 0) {
      log(`Captures inventory: ${captures.length} records`);
      return captures;
    }
  }
  warn('No captures inventory found in HAR');
  return [];
}

// ---------------------------------------------------------------------------
// Flow extraction  (projectFlowsWithDocuments)
// ---------------------------------------------------------------------------

function extractFlow(entries) {
  for (const entry of entries) {
    const { kind } = classifyEntry(entry);
    if (kind !== 'api') continue;
    const json = decodeBodyJSON(entry);
    if (!json) continue;
    const flows = json?.data?.projectFlowsWithDocuments?.flows;
    if (Array.isArray(flows) && flows.length > 0) {
      log(`Flow: "${flows[0].name}" with ${flows[0].editVersion?.doc?.steps?.length ?? 0} steps`);
      return flows[0];
    }
  }
  warn('No flow found in HAR — capture-only mode');
  // Diagnose the common export problem: the flow/captures requests were recorded but their response bodies were not
  // saved (Chrome drops bodies when the Network panel's buffer overflows in a long session).
  const opOf = e => { try { return JSON.parse(e.request?.postData?.text || '{}').operationName || ''; } catch { return ''; } };
  const lost = entries.filter(e => /^(ProjectFlowsWithDocuments|GetCaptures)$/.test(opOf(e)) && (e.response?.content?.size || 0) > 0 && !e.response?.content?.text);
  if (lost.length) {
    const noBody = entries.filter(e => (e.response?.content?.size || 0) > 0 && !e.response?.content?.text).length;
    warn('The HAR contains the flow request (' + [...new Set(lost.map(opOf))].join(', ') + ') but its response body was not saved (' + noBody + ' responses without body).\n' +
      '  Re-export the edit HAR: open the flow in the Navattic editor in a new tab with DevTools > Network open ("Preserve log", "Disable cache"),\n' +
      '  wait until the flow has loaded, then export the HAR right away. A short editor session is enough; the view HAR supplies the screens.');
  }
  return null;
}

// ---------------------------------------------------------------------------
// Asset extraction  (c.navattic.com/nv_static/* and image-resize)
// Map: originalUrl → { buf: Buffer, mimeType: string, ext: string }
// ---------------------------------------------------------------------------

const MIME_TO_EXT = {
  'image/svg+xml': 'svg', 'image/png': 'png', 'image/jpeg': 'jpg',
  'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif',
  'image/x-icon': 'ico', 'text/css': 'css', 'font/woff2': 'woff2',
  'font/woff': 'woff', 'font/ttf': 'ttf', 'application/font-woff2': 'woff2',
  'application/font-woff': 'woff', 'application/octet-stream': 'bin',
};

function mimeToExt(mime) {
  const base = (mime || '').split(';')[0].trim().toLowerCase();
  return MIME_TO_EXT[base] || base.split('/')[1] || 'bin';
}

function extractAssets(entries) {
  const assets = new Map(); // url → { buf, mimeType, ext }

  for (const entry of entries) {
    const { kind } = classifyEntry(entry);
    if (kind !== 'asset') continue;
    if (entry.response.status !== 200) continue;

    const content = entry.response.content;
    if (!content || !content.text) continue;

    const url = canonicalAssetUrl(entry.request.url);
    if (assets.has(url)) continue; // first occurrence wins

    const mimeType = (content.mimeType || '').split(';')[0].trim();
    const ext = mimeToExt(mimeType);
    const bodyBuf = decodeBody(entry);
    if (!bodyBuf || bodyBuf.length === 0) continue;

    assets.set(url, { buf: bodyBuf, mimeType, ext });
  }

  log(`Assets: ${assets.size} unique URLs`);
  return assets;
}

// ---------------------------------------------------------------------------
// URL normalization — strip query/fragment for asset matching
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Shared asset library — merges recovered assets into rawAssetMap before
// buildAssetStore runs, so normalization can resolve their URLs to asset: refs.
// Library path: factory/capture/navattic/asset-library/ (sibling of this script).
// ---------------------------------------------------------------------------

function loadSharedLibrary(rawAssetMap) {
  const libraryDir = path.join(__dirname, 'asset-library');
  const indexFile  = path.join(libraryDir, 'index.json');
  if (!fs.existsSync(indexFile)) return 0;

  let index;
  try { index = JSON.parse(fs.readFileSync(indexFile, 'utf8')); } catch { return 0; }

  let count = 0;
  // Same URL in several entries: an exact copy taken from a HAR wins over a reconstruction
  const reconstructed = e => /^recovered-from:/.test(e.source || '');
  const entries = [...(index.entries || [])].sort((a, b) => reconstructed(a) - reconstructed(b));
  for (const entry of entries) {
    if (rawAssetMap.has(entry.url)) continue; // HAR already has it — prefer HAR copy
    const assetPath = path.join(libraryDir, 'assets', `${entry.hash}.${entry.ext}`);
    if (!fs.existsSync(assetPath)) { warn(`Library asset missing on disk: ${entry.hash}`); continue; }
    const buf = fs.readFileSync(assetPath);
    rawAssetMap.set(entry.url, { buf, mimeType: entry.mime_type, ext: entry.ext, source: 'library' });
    count++;
  }

  if (count > 0) log(`Shared library: ${count} asset(s) added to asset map`);
  return count;
}

// ---------------------------------------------------------------------------
// Asset store: canonical registry with hash dedup
// { url → { hash, mimeType, ext, buf } }
// Also: hash → { hash, mimeType, ext, buf } for lookup
// ---------------------------------------------------------------------------

function buildAssetStore(assetMap) {
  const byUrl  = new Map();  // normalized url → entry
  const byHash = new Map();  // hash → entry

  for (const [url, { buf, mimeType, ext, source }] of assetMap) {
    const normUrl = normalizeAssetUrl(url);
    if (byUrl.has(normUrl)) continue;
    const hash = sha256hex(buf);
    if (!byHash.has(hash)) {
      byHash.set(hash, { hash, mimeType, ext, buf, originalUrl: url, source: source || 'har' });
    }
    byUrl.set(normUrl, byHash.get(hash));
    byUrl.set(url, byHash.get(hash));
  }

  return { byUrl, byHash };
}

// ---------------------------------------------------------------------------
// CSS processing — replace url(...) asset refs, preserve font escapes
// ---------------------------------------------------------------------------

function processCSS(cssText, assetStore, baseUrl) {
  // Replace url("...") and url('...') and url(...)
  return cssText.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (match, q, rawUrl) => {
    const resolved = resolveRelativeUrl(rawUrl.trim(), baseUrl);
    const asset = assetStore.byUrl.get(resolved) || assetStore.byUrl.get(rawUrl.trim());
    if (asset) {
      return `url("asset:${asset.hash}")`;
    }
    // For external URLs in inert contexts (display:none CSS etc.), blank them out
    if (rawUrl.startsWith('http') && !rawUrl.includes('navattic.com')) {
      return `url("")`;
    }
    return match;
  });
}

function resolveRelativeUrl(url, base) {
  if (!url || url.startsWith('data:') || url.startsWith('asset:')) return url;
  try {
    if (!base) return url;
    return new URL(url, base).toString();
  } catch {
    return url;
  }
}

// ---------------------------------------------------------------------------
// DOM normalization
// Converts source snapshot node tree → canonical normalized node tree
// - Adds data-capture-id on element nodes
// - Processes CSS text with asset URL replacement
// - Strips script nodes and on* event handler attrs
// - Strips meta redirects
// - Flags shadow relationships
// - Replaces asset URLs in attrs with asset:<hash> references
//
// shadowDOMStructure is filled in after inspecting actual snapshot format.
// ---------------------------------------------------------------------------


const SKIP_TAGS = new Set(['script', 'noscript']);

function normalizeAttrs(attrs, assetStore, tag) {
  if (!attrs) return {};
  const out = {};
  for (const [k, v] of Object.entries(attrs)) {
    // Strip event handlers
    if (k.startsWith('on')) continue;
    // Strip meta http-equiv refresh
    if (tag === 'meta' && k === 'http-equiv' && (v || '').toLowerCase() === 'refresh') continue;

    // Resolve URL-bearing attributes to asset: refs
    if (v !== null && v !== undefined) {
      const resolved = resolveAttrToAsset(k, v, assetStore);
      out[k] = resolved;
    } else {
      out[k] = v;
    }
  }
  return out;
}

const URL_ATTRS = new Set(['src', 'href', 'xlink:href', 'action', 'poster', 'data', 'srcset']);
const STYLE_ATTR = 'style';

function resolveAttrToAsset(attrName, value, assetStore) {
  if (!value || typeof value !== 'string') return value;
  if (value.startsWith('data:') || value.startsWith('asset:')) return value;

  if (URL_ATTRS.has(attrName)) {
    // Split URL fragment before lookup (SVG use href: https://...nv_static/xxx#symbol-id)
    const hashIdx = value.lastIndexOf('#');
    const baseUrl  = hashIdx >= 0 ? value.slice(0, hashIdx) : value;
    const fragment = hashIdx >= 0 ? value.slice(hashIdx) : ''; // includes '#'

    const asset = assetStore.byUrl.get(baseUrl)
                || assetStore.byUrl.get(normalizeAssetUrl(baseUrl));
    if (asset) return `asset:${asset.hash}${fragment}`;
    return value;
  }

  if (attrName === STYLE_ATTR) {
    return processCSS(value, assetStore, null);
  }

  return value;
}

// Collect all asset hashes referenced in the normalized tree
function collectAssetRefs(node, refs = new Set()) {
  if (!node) return refs;
  if (node.attrs) {
    for (const v of Object.values(node.attrs)) {
      if (typeof v !== 'string') continue;
      if (v.startsWith('asset:')) {
        const ref = v.slice(6);
        refs.add(ref.includes('#') ? ref.slice(0, ref.indexOf('#')) : ref);
      }
      // refs inside a value, e.g. style="mask-image:url(asset:…)" or background-image: without
      // this the hash is not in asset_hashes and the serializer blanks the url() (empty icons)
      if (v.includes('asset:', 1)) for (const m of v.matchAll(/asset:([a-f0-9]{64})/g)) refs.add(m[1]);
    }
  }
  if (node.text && typeof node.text === 'string') {
    // CSS text in style nodes
    const matches = node.text.matchAll(/asset:([a-f0-9]{64})/g);
    for (const m of matches) refs.add(m[1]);
  }
  for (const child of (node.children || [])) collectAssetRefs(child, refs);
  return refs;
}

// Core DOM normalization — handles types 0,1,2,3 and special shadow node types.
// shadowRootType: the numeric type value that represents a shadow root node
// (determined from actual snapshot data inspection; set after fork returns).
// Until fork returns, we handle via isShadowHost/isShadow flags as fallback.
function normalizeNode(srcNode, assetStore, cssBaseUrl, shadowRootType) {
  if (!srcNode) return null;

  const type = srcNode.type;

  // Document node (type 0)
  if (type === 0) {
    return {
      id: srcNode.id,
      type: 0,
      children: (srcNode.childNodes || [])
        .map(c => normalizeNode(c, assetStore, cssBaseUrl, shadowRootType))
        .filter(Boolean),
    };
  }

  // DOCTYPE (type 1)
  if (type === 1) {
    return {
      id: srcNode.id,
      type: 1,
      public_id: srcNode.publicId || null,
      system_id: srcNode.systemId || null,
      children: [],
    };
  }

  // Text node (type 3)
  if (type === 3) {
    return {
      id: srcNode.id,
      type: 3,
      text: srcNode.textContent ?? '',
      children: [],
    };
  }

  // Type 5 — Lit template marker comments (e.g. "?lit$702221606$")
  // Render as HTML comments; they carry no visual content.
  if (type === 5) {
    return {
      id: srcNode.id,
      type: 5,
      text: srcNode.textContent ?? '',
      children: [],
    };
  }

  // Shadow root node (special type seen in some rrweb-derived formats)
  // Not observed in these fixtures (shadow DOM uses isShadow flag instead).
  if (shadowRootType !== null && type === shadowRootType) {
    return {
      id: srcNode.id,
      type: shadowRootType,
      _shadowRoot: true,
      children: (srcNode.childNodes || [])
        .map(c => normalizeNode(c, assetStore, cssBaseUrl, shadowRootType))
        .filter(Boolean),
    };
  }

  // Element node (type 2 or other treated as element)
  const tag = (srcNode.tagName || '').toLowerCase();
  if (SKIP_TAGS.has(tag)) return null;

  const isShadowHost = !!srcNode.isShadowHost;
  const isShadow     = !!srcNode.isShadow;
  const isStyle      = !!srcNode.isStyle;
  const xmlns        = srcNode.xmlns || null;

  const attrs = normalizeAttrs(srcNode.attributes || {}, assetStore, tag);
  // Add stable capture-scoped ID for renderer targeting
  attrs['data-capture-id'] = String(srcNode.id);

  let children = (srcNode.childNodes || [])
    .map(c => normalizeNode(c, assetStore, cssBaseUrl, shadowRootType))
    .filter(Boolean);

  // Process CSS text content in <style> nodes — fix mojibake then replace asset URLs
  if (isStyle) {
    children = children.map(child => {
      if (child.type === 3 && child.text) {
        return { ...child, text: processCSS(fixCSSMojibake(child.text), assetStore, cssBaseUrl) };
      }
      return child;
    });
  }

  return {
    id: srcNode.id,
    type: 2,
    tag,
    attrs,
    children,
    is_shadow_host: isShadowHost || undefined,
    is_shadow:      isShadow     || undefined,
    is_style:       isStyle      || undefined,
    xmlns:          xmlns        || undefined,
  };
}

// Clean up undefined fields before JSON serialization
function stripUndefined(obj) {
  if (Array.isArray(obj)) return obj.map(stripUndefined);
  if (obj !== null && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out;
  }
  return obj;
}

// ---------------------------------------------------------------------------
// Flow normalization — strips PII/scheduler fields, maps to canonical schema
// ---------------------------------------------------------------------------

const SCHEDULER_FIELDS = new Set([
  'calendlyURL','chiliPiperURL','chiliPiperAdvanceOnDisqualified',
  'hubspotFormId','hubspotPortalId','hubspotRegion','hubspotMeetingURL',
  'marketoFormId','marketoMunchkinId','pardotFormId','pardotBusinessUnitId',
  'embedFormPrefill','defaultSchedulerURL','revenueHeroSchedulerURL',
  'googleCalendarSchedulerURL','personalizedScheduler','schedulerFallbackURL',
  'enhancedFormId','enhancedForm','enhancedFormLayout','layout',
  'videoId','video','videoOptions','voiceover','presenterNotes','videoAvatar',
  'transcript','narrationDisabledDurationMs',
]);

function normalizeAction(vendorAction) {
  if (!vendorAction) return null;
  const t = (vendorAction.type || '').toUpperCase();
  if (t === 'NEXT_STEP') return { type: 'next' };
  if (t === 'PREV_STEP') return { type: 'previous' };
  if (t === 'FINISH')    return { type: 'finish' };
  if (t === 'NAVIGATE_TO_STEP') {
    const targetId = vendorAction.stepId || vendorAction.targetId || null;
    return { type: 'go-to-step', target_step_id: targetId };
  }
  return null; // unsupported — caller records in report
}

function normalizeSelector(sel) {
  if (!sel) return null;
  return {
    nv_id:            sel.nv_id ?? sel.nvId ?? null,
    css_selector:     sel.cssSelector ?? null,
    dimensions:       sel.dimensions ? {
      left:   sel.dimensions.left,
      top:    sel.dimensions.top,
      width:  sel.dimensions.width,
      height: sel.dimensions.height,
    } : null,
    screenshot_width:  sel.screenshotWidth  ?? null,
    screenshot_height: sel.screenshotHeight ?? null,
  };
}

function normalizeBeacon(beacon, stepId, unsupportedActions) {
  const actions = [];
  for (const a of (beacon.actions || [])) {
    const na = normalizeAction(a);
    if (na) {
      actions.push(na);
    } else if (a?.type) {
      unsupportedActions.push({ step_id: stepId, action_type: a.type, note: 'in beacon' });
    }
  }
  return {
    id: beacon.id || String(Math.random()),
    selector: normalizeSelector(beacon.selector),
    actions,
    show_highlight: beacon.showAnchorHighlight !== false,
    hide_beacon:    !!beacon.hideBeaconCircle,
    position: beacon.position ? normalizeSelector(beacon.position) : undefined,
  };
}

function normalizeStep(step, captureIdMap, captureRecordIdMap, unsupportedActions) {
  // Map capture id from vendor to our canonical capture id.
  // Flow steps carry a minimal capture object (only webData.id/screenshot); the
  // nodeKey lives in the full captures inventory, accessed via captureRecordIdMap.
  const vendorCaptureId = step.capture?.id;
  const nodeKey = step.capture?.webData?.version?.nodeKey
               || captureRecordIdMap.get(vendorCaptureId);
  const captureId = captureIdMap.get(nodeKey)
                 || `cap-${nodeKey || vendorCaptureId}`;

  const beacons = (step.beacons || []).map(b => normalizeBeacon(b, step.id, unsupportedActions));

  const narration = (step.multilingualTipTapContent || []).map(mtc => ({
    language: mtc.language || 'en',
    content: mtc.content || {},
  }));

  const settings = {};
  if (step.showBackdrop      != null) settings.backdrop           = !!step.showBackdrop;
  if (step.resetScrollToTop  != null) settings.reset_scroll       = !!step.resetScrollToTop;
  if (step.disableAutoscroll != null) settings.disable_autoscroll = !!step.disableAutoscroll;
  if (step.lockHorizontalScroll != null) settings.lock_horizontal = !!step.lockHorizontalScroll;
  if (step.lockVerticalScroll   != null) settings.lock_vertical   = !!step.lockVerticalScroll;
  if (step.hideNavigationBtns   != null) settings.hide_nav        = !!step.hideNavigationBtns;
  if (step.markCompleted        != null) settings.mark_completed  = !!step.markCompleted;

  return stripUndefined({
    id:         step.commonId || step.id,
    order:      step.order,
    capture_id: captureId,
    node_key:   nodeKey || null,
    title:      step.name || null,
    appearance: step.appearance || 'TOOLTIP',
    narration,
    selector:   normalizeSelector(step.selector),
    beacons,
    settings,
    patches: [],
  });
}

function normalizeFlow(vendorFlow, captureIdMap, captureRecordIdMap) {
  const doc = vendorFlow.editVersion?.doc || {};
  const unsupportedActions = [];

  const steps = (doc.steps || [])
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(s => normalizeStep(s, captureIdMap, captureRecordIdMap, unsupportedActions));

  const settings = {};
  if (doc.hasNavigationBtns     != null) settings.has_nav_btns  = !!doc.hasNavigationBtns;
  if (doc.keyboardNavigation    != null) settings.keyboard_nav  = !!doc.keyboardNavigation;
  if (doc.hasStepCount          != null) settings.has_step_count = !!doc.hasStepCount;

  return {
    flow: stripUndefined({
      schema_version:     '1',
      schema_name:        'flow',
      id:                 vendorFlow.id,
      title:              vendorFlow.name || 'Unnamed Flow',
      source_fingerprint: '', // filled by caller
      settings,
      steps,
    }),
    unsupportedActions,
  };
}

// ---------------------------------------------------------------------------
// File output helpers
// ---------------------------------------------------------------------------

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// ---------------------------------------------------------------------------
// Auto-enrich shared library — after each import, persist any new SVG sprites
// (with symbols) found in the HAR into the shared library for future imports.
// ---------------------------------------------------------------------------

function enrichSharedLibrary(assetStore) {
  const libraryDir = path.join(__dirname, 'asset-library');
  const indexFile  = path.join(libraryDir, 'index.json');

  let index;
  try {
    index = fs.existsSync(indexFile)
      ? JSON.parse(fs.readFileSync(indexFile, 'utf8'))
      : { schema_version: '1', entries: [] };
  } catch { return 0; }

  const existingHashes = new Set((index.entries || []).map(e => e.hash));
  const assetDir = path.join(libraryDir, 'assets');
  let added = 0;

  for (const [, entry] of assetStore.byHash) {
    if (entry.source === 'library') continue; // already in library
    if (entry.ext !== 'svg' && entry.mimeType !== 'image/svg+xml') continue;
    if (existingHashes.has(entry.hash)) continue;

    const symbols = extractSvgSymbols(entry.buf.toString('utf8'));
    if (symbols.size === 0) continue;

    fs.mkdirSync(assetDir, { recursive: true });
    fs.writeFileSync(path.join(assetDir, `${entry.hash}.svg`), entry.buf);

    const symbolIds = Array.from(symbols.keys());
    index.entries.push({
      url:               entry.originalUrl,
      hash:              entry.hash,
      mime_type:         'image/svg+xml',
      ext:               'svg',
      source:            'auto-enriched',
      notes:             `Auto-enriched from HAR import: ${symbolIds.length} symbol(s)`,
      recovered_symbols: symbolIds,
      recovered_at:      new Date().toISOString(),
    });
    existingHashes.add(entry.hash);
    added++;
  }

  if (added > 0) {
    fs.writeFileSync(indexFile, JSON.stringify(index, null, 2), 'utf8');
    log(`Library enriched: ${added} new SVG sprite(s) added for future imports`);
  }
  return added;
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

async function main() {
  const args = parseArgs(process.argv);
  const inputPath = path.resolve(args.input);
  const outputBase = path.resolve(args.output);

  // Load HAR entries
  let entries;
  const ext = path.extname(inputPath).toLowerCase();
  const isDir = fs.statSync(inputPath).isDirectory();
  let dirHars = [];
  if (isDir) {
    // A folder of HARs (e.g. view + edit exports of one journey) is processed like the HARs inside a ZIP
    dirHars = fs.readdirSync(inputPath).filter(isHar).sort((a, b) => harName(a) < harName(b) ? -1 : 1);
    if (!dirHars.length) die('Folder contains no .har files');
    log(`Found ${dirHars.length} HAR file(s) in folder: ${dirHars.join(', ')}`);
    entries = [];
    for (const f of dirHars) { const es = loadHARFile(path.join(inputPath, f)); for (const e of es) e._sourceFile = harName(f); entries.push(...es); }
  } else if (ext === '.zip') {
    entries = loadZIPFile(inputPath);
  } else if (isHar(inputPath)) {
    entries = loadHARFile(inputPath);
    for (const e of entries) e._sourceFile = harName(path.basename(inputPath));
  } else {
    die(`Unknown input type: ${ext}. Expected .har, .har.gz or .zip`);
  }

  log(`Total entries: ${entries.length}`);

  // Source fingerprint
  let sourceFingerprint, sourceFileInfo;
  if (isDir) {
    sourceFileInfo = dirHars.map(f => { const b = readHar(path.join(inputPath, f)); return { filename: path.basename(inputPath) + '/' + harName(f), sha256: sha256hex(b), size_bytes: b.length }; });
    sourceFingerprint = sha256hex(Buffer.from(sourceFileInfo.map(i => i.sha256).join('\n')));
  } else {
    const sourceBuf = isHar(inputPath) ? readHar(inputPath) : fs.readFileSync(inputPath);
    sourceFingerprint = sha256hex(sourceBuf);
    sourceFileInfo = [{ filename: harName(path.basename(inputPath)), sha256: sourceFingerprint, size_bytes: sourceBuf.length }];
  }

  // Determine reference ID
  const refId = args.id || `ref-${sourceFingerprint.slice(0, 8)}`;
  const internalDir = PATHS.internal(path.join(outputBase, refId));
  const capturesDir = path.join(internalDir, 'captures');
  const assetsDir   = path.join(internalDir, 'assets');
  const previewsDir = path.join(internalDir, 'previews');
  ensureDir(capturesDir);
  ensureDir(assetsDir);
  ensureDir(previewsDir);

  log(`\nOutput: ${internalDir}`);

  // Extract all data
  log('\n--- Extracting snapshots ---');
  const snapshotMap = extractSnapshots(entries);

  log('\n--- Extracting captures inventory ---');
  const captureRecords = extractCaptures(entries);

  log('\n--- Extracting flow ---');
  const vendorFlow = extractFlow(entries);

  log('\n--- Extracting assets ---');
  const rawAssetMap = extractAssets(entries);

  log('\n--- Loading shared asset library ---');
  const libraryCount = loadSharedLibrary(rawAssetMap);

  const assetStore = buildAssetStore(rawAssetMap);
  log(`Asset store: ${assetStore.byHash.size} unique hashes (${libraryCount} from library)`);

  // Determine shadow root node type from actual snapshot data
  // (Inspect first snapshot to find any node types > 3)
  let shadowRootType = null;
  for (const [, snap] of snapshotMap) {
    shadowRootType = detectShadowRootType(snap.parsed);
    break;
  }
  if (shadowRootType !== null) {
    log(`Shadow root node type detected: ${shadowRootType}`);
  } else {
    log('No dedicated shadow root node type found — using isShadow flag approach');
  }

  // Build capture ID map: nodeKey → canonical id
  const captureIdMap      = new Map(); // nodeKey → canonical id
  const captureRecordsById = new Map(); // nodeKey → record
  // captureRecordIdMap: vendor captureRecord.id → nodeKey
  // (flow step.capture only has the record id, not the nodeKey)
  const captureRecordIdMap = new Map();

  for (const cap of captureRecords) {
    const nk = cap.webData?.version?.nodeKey;
    if (nk) {
      const capId = `cap-${nk}`;
      captureIdMap.set(nk, capId);
      captureRecordsById.set(nk, cap);
      captureRecordIdMap.set(cap.id, nk);
    }
  }
  // Also map any nodeKeys from snapshots not in inventory
  for (const [nk] of snapshotMap) {
    if (!captureIdMap.has(nk)) captureIdMap.set(nk, `cap-${nk}`);
  }

  // Normalize and write each capture
  const manifestCaptures = [];
  const captureStatuses  = [];
  let sanitizationTotals = {
    pii_stripped_responses: 0,
    script_nodes_removed: 0,
    event_handler_attrs_removed: 0,
    inert_external_urls_stripped: 0,
    meta_redirects_removed: 0,
  };

  // Count PII-discarded entries
  for (const entry of entries) {
    if (classifyEntry(entry).kind === 'pii-discard') {
      sanitizationTotals.pii_stripped_responses++;
    }
  }
  log(`\n--- Normalizing ${snapshotMap.size} captures ---`);

  for (const [nodeKey, { parsed: snapshot }] of snapshotMap) {
    const captureId = captureIdMap.get(nodeKey) || `cap-${nodeKey}`;
    const record    = captureRecordsById.get(nodeKey);

    const viewport = {
      width:  snapshot.clientWidth  || 1920,
      height: snapshot.clientHeight || 945,
      dpr:    1,
    };

    // Determine CSS base URL for relative URL resolution
    // (Use first stylesheet URL found in assets as heuristic)
    const cssBaseUrl = `https://c.navattic.com/nv_static/`;

    // Normalize DOM tree
    const normalizedDom = normalizeNode(snapshot, assetStore, cssBaseUrl, shadowRootType);

    // Collect asset refs
    const assetHashSet = collectAssetRefs(normalizedDom);
    const assetHashes  = Array.from(assetHashSet);

    const normalizedCapture = stripUndefined({
      schema_version:   '1',
      schema_name:      'capture',
      id:               captureId,
      node_key:         nodeKey,
      source_name:      record?.name || null,
      original_url:     record?.webData?.originalUrl || null,
      viewport,
      snapshot_version: snapshot.snapshotVersion || 0,
      xmlns_map:        snapshot.xmlnsMap || {},
      injected_fonts:   snapshot.injectedFonts || [],
      dom:              normalizedDom,
      asset_hashes:     assetHashes,
    });

    const captureFile = path.join(capturesDir, `${nodeKey}.json`);
    writeJSON(captureFile, normalizedCapture);

    // Generate standalone preview HTML
    const previewHtml = buildPreviewHTML(normalizedCapture, assetStore);
    fs.writeFileSync(path.join(previewsDir, `${nodeKey}.html`), previewHtml, 'utf8');

    // Build manifest entry
    manifestCaptures.push({
      id:           captureId,
      node_key:     nodeKey,
      source_name:  record?.name || null,
      original_url: record?.webData?.originalUrl || null,
      viewport,
      file:         `captures/${nodeKey}.json`,
      asset_hashes: assetHashes,
    });

    captureStatuses.push({
      node_key: nodeKey,
      name:     record?.name || null,
      viewport,
      status:   'ok',
    });

    process.stdout.write('.');
  }
  log('\n');

  // Write binary asset files
  log(`--- Writing ${assetStore.byHash.size} asset files ---`);
  const manifestAssets = [];
  let unresolvedAssets = [];

  for (const [hash, entry] of assetStore.byHash) {
    const assetPath = path.join(assetsDir, `${hash}.${entry.ext}`);
    fs.writeFileSync(assetPath, entry.buf);
    manifestAssets.push({
      hash,
      media_type:   entry.mimeType,
      ext:          entry.ext,
      original_url: entry.originalUrl,
      size_bytes:   entry.buf.length,
      validation:   'exact',
      provenance:   entry.source || 'har',
    });
  }

  // Collect unresolved assets from two sources:
  // 1. asset: hashes in normalized captures not in asset store
  const resolvedHashes = new Set(assetStore.byHash.keys());
  const allReferencedHashes = new Set();
  for (const cap of manifestCaptures) {
    for (const h of cap.asset_hashes) allReferencedHashes.add(h);
  }
  for (const h of allReferencedHashes) {
    if (!resolvedHashes.has(h)) {
      unresolvedAssets.push({ hash: h, reason: 'hash not in asset store', referenced_by: [] });
    }
  }

  // 2. URLs in key attributes that could not be matched to asset store (stayed as raw URL)
  const NAVATTIC_STATIC = /https?:\/\/c\.navattic\.com\/nv_static\//;
  const URL_BEARING_ATTRS = new Set(['src','href','xlink:href','action','poster','data']);
  const rawUrlsInDOM = new Map(); // url → Set<nodeKey>

  function addCssUrls(css, nodeKey) {
    if (!NAVATTIC_STATIC.test(css)) return;
    for (const m of css.matchAll(/url\(\s*["']?(https?:\/\/c\.navattic\.com\/nv_static\/[^"')\s]+)/g)) {
      const baseUrl = m[1].split('#')[0];
      if (!rawUrlsInDOM.has(baseUrl)) rawUrlsInDOM.set(baseUrl, new Set());
      rawUrlsInDOM.get(baseUrl).add(nodeKey);
    }
  }

  function scanForRawUrls(node, nodeKey) {
    if (!node) return;
    if (node.attrs) {
      for (const [k, v] of Object.entries(node.attrs)) {
        if (!URL_BEARING_ATTRS.has(k)) continue;
        if (typeof v !== 'string') continue;
        if (v.startsWith('asset:') || v.startsWith('data:') || !NAVATTIC_STATIC.test(v)) continue;
        const baseUrl = v.split('#')[0];
        if (!rawUrlsInDOM.has(baseUrl)) rawUrlsInDOM.set(baseUrl, new Set());
        rawUrlsInDOM.get(baseUrl).add(nodeKey);
      }
      // Also check inline style attrs for unresolved url() refs
      addCssUrls(node.attrs['style'] || '', nodeKey);
    }
    // CSS text of <style> elements (e.g. icon-set stylesheets with mask-image:url(nv_static…))
    if (node.is_style || node.tag === 'style') for (const c of node.children || []) if (c.type === 3) addCssUrls(c.text || '', nodeKey);
    for (const child of (node.children || [])) scanForRawUrls(child, nodeKey);
  }

  // Load normalized captures and scan them
  for (const cap of manifestCaptures) {
    try {
      const capData = JSON.parse(fs.readFileSync(path.join(capturesDir, `${cap.node_key}.json`), 'utf8'));
      scanForRawUrls(capData.dom, cap.node_key);
    } catch {}
  }
  for (const [url, refs] of rawUrlsInDOM) {
    unresolvedAssets.push({
      url,
      reason: 'nv_static URL not found in HAR (possibly loaded from browser cache during recording)',
      referenced_by: Array.from(refs),
    });
  }

  // Write captures manifest
  const capturesManifest = {
    schema_version:     '1',
    schema_name:        'captures-manifest',
    adapter:            'navattic-har',
    adapter_version:    '1.0.0',
    source_fingerprint: sourceFingerprint,
    source_files:       sourceFileInfo,
    imported_at:        new Date().toISOString(),
    ...(args.authorization ? { provenance: { authorization: String(args.authorization), recorded_at: new Date().toISOString().slice(0, 10) } } : {}),
    captures:           manifestCaptures,
    assets:             manifestAssets,
  };
  writeJSON(path.join(internalDir, 'captures-manifest.json'), capturesManifest);

  // Normalize and write flow
  let unsupportedActions = [];
  if (vendorFlow) {
    const { flow, unsupportedActions: ua } = normalizeFlow(vendorFlow, captureIdMap, captureRecordIdMap);
    flow.source_fingerprint = sourceFingerprint;
    writeJSON(path.join(internalDir, 'flow.json'), flow);
    unsupportedActions = ua;
    log(`Flow written: ${flow.steps.length} steps`);
  }

  // Write import report
  const importReport = {
    schema_version:     '1',
    schema_name:        'import-report',
    adapter:            'navattic-har',
    adapter_version:    '1.0.0',
    imported_at:        new Date().toISOString(),
    source_fingerprint: sourceFingerprint,
    source_files:       sourceFileInfo,
    counts: {
      snapshot_requests:   entries.filter(e => classifyEntry(e).kind === 'snapshot').length,
      unique_nodekeys:     snapshotMap.size,
      capture_records:     captureRecords.length,
      flow_steps:          vendorFlow ? (vendorFlow.editVersion?.doc?.steps?.length || 0) : 0,
      assets_total:        assetStore.byHash.size + unresolvedAssets.length,
      assets_resolved:     assetStore.byHash.size,
      assets_from_har:     assetStore.byHash.size - libraryCount,
      assets_from_library: libraryCount,
      assets_unresolved:   unresolvedAssets.length,
    },
    captures:            captureStatuses,
    unresolved_assets:   unresolvedAssets,
    unsupported_step_actions: unsupportedActions,
    sanitization:        sanitizationTotals,
    visual_review_status: 'pending',
    warnings: [],
  };
  writeJSON(path.join(internalDir, 'import-report.json'), importReport);

  // Auto-enrich shared library with any new SVG sprites found in this HAR
  log('\n--- Enriching shared asset library ---');
  enrichSharedLibrary(assetStore);

  // Summary
  { const v = require('../recording.js').validate(path.join(outputBase, refId));   // the normalized recording contract
    if (v.E.length) die('the written recording does not meet the recording contract:\n- ' + v.E.join('\n- ')); }
  log('\n=== Import complete ===');
  log(`  Reference ID:    ${refId}`);
  log(`  Captures:        ${snapshotMap.size} normalized`);
  log(`  Assets:          ${assetStore.byHash.size} files written`);
  log(`  Unresolved:      ${unresolvedAssets.length}`);
  log(`  Flow steps:      ${importReport.counts.flow_steps}`);
  log(`  PII stripped:    ${sanitizationTotals.pii_stripped_responses} responses`);
  log(`  Previews:        ${previewsDir}`);
  log(`\nOpen a preview to verify visual fidelity:`);
  for (const [nodeKey] of Array.from(snapshotMap).slice(0, 3)) {
    log(`  ${path.join(previewsDir, nodeKey + '.html')}`);
  }
  if (unresolvedAssets.length > 0) {
    warn(`\n${unresolvedAssets.length} unresolved assets — visual_review_status remains 'pending'. Check import-report.json.`);
  }
}

// ---------------------------------------------------------------------------
// Shadow root type detection — inspect first snapshot for node types > 3
// In rrweb-derived formats, shadow roots are often type 11
// ---------------------------------------------------------------------------

function detectShadowRootType(snapshot) {
  const typeCounts = new Map();
  walkNodeTypes(snapshot, typeCounts);
  for (const [type] of typeCounts) {
    if (type > 3 && type !== 7) { // 7 is typically CDATA in some formats
      log(`  Detected non-standard node type: ${type} (count: ${typeCounts.get(type)})`);
    }
  }
  // rrweb uses type 11 for shadow root
  if (typeCounts.has(11)) return 11;
  return null;
}

function walkNodeTypes(node, counts) {
  if (!node) return;
  const t = node.type;
  counts.set(t, (counts.get(t) || 0) + 1);
  for (const child of (node.childNodes || [])) walkNodeTypes(child, counts);
}

// ---------------------------------------------------------------------------

main().catch(err => { console.error(err); process.exit(1); });
