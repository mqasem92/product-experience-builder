'use strict';
/**
 * Product Experience Builder: the preview writer of the normalized recording (capture layer, provider-independent). Turns one
 * normalized capture (factory/schema/capture.v1.schema.json) and its asset store into the self-contained offline
 * preview page previews/<node>.html (inline CSS, fonts, images and SVG sprites; no external requests). Any
 * capture provider writes its recordings with it.
 *
 *   buildPreviewHTML(capture, assetStore)   the preview page
 */
const zlib = require('zlib');
const NESTING = require('./nesting.js');

const VOID_ELEMENTS = new Set([
  'area','base','br','col','embed','hr','img','input','link','meta',
  'param','source','track','wbr'
]);

function normalizeAssetUrl(url) {
  try {
    const u = new URL(url);
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return url;
  }
}

// ---------------------------------------------------------------------------
// CSS asset processing — replaces url() refs with data: URIs inline.
// Called at HTML-build time so external CSS files become self-contained.
// ---------------------------------------------------------------------------

function processRawCSS(cssText, assetStore) {
  return cssText.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (match, q, rawUrl) => {
    const url = rawUrl.trim();
    if (!url || url.startsWith('data:') || url.startsWith('#')) return match;

    // Split fragment (SVG sprite use pattern)
    const hashIdx = url.lastIndexOf('#');
    const baseUrl  = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
    const fragment = hashIdx >= 0 ? url.slice(hashIdx) : '';

    const asset = assetStore.byUrl.get(baseUrl)
                || assetStore.byUrl.get(normalizeAssetUrl(baseUrl));
    if (asset) {
      const dataUri = `data:${asset.mimeType};base64,${asset.buf.toString('base64')}`;
      return `url("${dataUri}${fragment}")`;
    }
    // External URL not in asset store — blank it out (keep layout, lose image)
    if (url.startsWith('http')) return 'url("")';
    return match;
  });
}

// ---------------------------------------------------------------------------
// CSS mojibake repair — PUA icon bytes were stored as Latin-1 / Windows-1252
// chars and then re-encoded, producing multi-character sequences for a single
// PUA codepoint.  Handles both encodings:
//   Latin-1:      byte value == char codepoint (0x80–0xFF → U+0080–U+00FF)
//   Windows-1252: bytes 0x80–0x9F map to typographic chars (€, „, †, ‡, …)
// Only repairs 3-byte UTF-8 sequences whose result is in PUA (U+E000–U+F8FF).
// ---------------------------------------------------------------------------

// Windows-1252 special codepoints for bytes 0x80–0x9F
const W1252_TO_BYTE = new Map([
  [0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A],
  [0x2039, 0x8B], [0x0152, 0x8C], [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92],
  [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A], [0x203A, 0x9B], [0x0153, 0x9C],
  [0x017E, 0x9E], [0x0178, 0x9F],
]);

function charToW1252Byte(c) {
  const cp = c.charCodeAt(0);
  if (cp <= 0xFF) return cp;                 // Latin-1 direct
  return W1252_TO_BYTE.get(cp) ?? null;      // W1252 special
}

function fixCSSMojibake(text) {
  if (!text || !/[îï]/.test(text)) return text;   // every sequence it repairs starts with one of these
  const out = [];
  let i = 0;
  while (i < text.length) {
    const b0 = charToW1252Byte(text[i]);
    if (b0 !== null && (b0 === 0xEE || b0 === 0xEF) && i + 2 < text.length) {
      const b1 = charToW1252Byte(text[i + 1]);
      const b2 = charToW1252Byte(text[i + 2]);
      if (b1 !== null && b1 >= 0x80 && b1 <= 0xBF &&
          b2 !== null && b2 >= 0x80 && b2 <= 0xBF) {
        const decoded = Buffer.from([b0, b1, b2]).toString('utf8');
        const cp = decoded.codePointAt(0);
        if (cp >= 0xE000 && cp <= 0xF8FF) {
          out.push(decoded);
          i += 3;
          continue;
        }
      }
    }
    out.push(text[i]);
    i++;
  }
  return out.join('');
}

// ---------------------------------------------------------------------------
// Unused web fonts. A page can declare far more @font-face rules than it uses (an office suite declares the fonts of
// every language: over 600 MB on one screen, beyond the length of a string). A browser loads a face only for a family
// that a style names, so a face carrying a file whose family is named nowhere else on the screen is left out: the screen
// renders the same. Conservative: a family counts as used when its name appears anywhere in the screen's other style
// text or in any attribute; a face whose family cannot be read (none, or CSS escapes) is kept.
// ---------------------------------------------------------------------------

const FONT_FACE = /@font-face\s*\{[^}]*\}/gi;

function usedFamilyTest(dom, cssTexts) {
  const texts = cssTexts.map(t => t.replace(FONT_FACE, '').toLowerCase());
  (function walk(n) {
    if (!n) return;
    for (const v of Object.values(n.attrs || {})) if (v != null) texts.push(String(v).toLowerCase());
    if (n.is_style || n.tag === 'style') for (const c of n.children || []) if (c.type === 3) texts.push(String(c.text || '').replace(FONT_FACE, '').toLowerCase());
    for (const c of n.children || []) walk(c);
  })(dom);
  return family => texts.some(t => t.includes(family));
}

function dropUnusedFaces(css, used) {
  if (!used || !css || !/@font-face/i.test(css)) return css;
  return css.replace(FONT_FACE, block => {
    if (!/url\(/i.test(block)) return block;
    const m = block.match(/font-family\s*:\s*([^;}]+)/i);
    const fams = m ? m[1].split(',').map(f => f.trim().replace(/^(['"])(.*)\1$/, '$2').toLowerCase()).filter(Boolean) : [];
    if (!fams.length || fams.some(f => f.includes('\\') || used(f))) return block;
    return '/* unused font left out */';
  });
}

// hash → data: URI, made on first use (an unused file is never encoded)
function lazyDataUris(hashes, assetStore) {
  const have = new Set((hashes || []).filter(h => assetStore.byHash.has(h))), made = new Map();
  return {
    size: have.size,
    has: h => have.has(h),
    get(h) {
      if (!have.has(h)) return undefined;
      if (!made.has(h)) { const e = assetStore.byHash.get(h); made.set(h, `data:${e.mimeType};base64,${e.buf.toString('base64')}`); }
      return made.get(h);
    },
  };
}

// ---------------------------------------------------------------------------
// HTML entity unescaping — rrweb may encode > as &gt; in CSS textContent nodes.
// We must decode before emitting raw CSS inside <style> tags.
// ---------------------------------------------------------------------------

function unescapeHtmlEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

// ---------------------------------------------------------------------------
// SVG sprite symbol recovery — extracts <symbol> elements from sprite files
// and inlines them so <use href="#id"> works fully offline (no fragment-into-
// data-URI, which browsers reject).
// ---------------------------------------------------------------------------

function extractSvgSymbols(svgText) {
  const symbols = new Map(); // id → full <symbol>...</symbol> html
  const re = /<symbol\b([^>]*?)>([\s\S]*?)<\/symbol>/g;
  let m;
  while ((m = re.exec(svgText)) !== null) {
    const attrs = m[1];
    const inner = m[2];
    const idMatch = attrs.match(/\bid="([^"]+)"/);
    if (!idMatch) continue;
    symbols.set(idMatch[1], `<symbol${attrs}>${inner}</symbol>`);
  }
  return symbols;
}

function buildSvgSymbolMap(assetStore) {
  const map = new Map(); // hash → Map(symbolId → htmlString)
  map.files = new Map();  // hash → svg text, for <use> refs to non-symbol elements
  for (const [hash, entry] of assetStore.byHash) {
    if (entry.ext !== 'svg' && entry.mimeType !== 'image/svg+xml') continue;
    map.files.set(hash, entry.buf.toString('utf8'));
    const symbolMap = extractSvgSymbols(map.files.get(hash));
    if (symbolMap.size > 0) map.set(hash, symbolMap);
  }
  return map;
}

// Build a flat catalog of all known symbols across every SVG sprite in the asset
// store.  Used as a fallback for <use> refs whose sprite URL is
// not in the asset store: if the symbolId exists in a compatible sprite, reuse it.
function buildSymbolCatalog(assetStore) {
  const catalog = new Map(); // symbolId → svgText (first occurrence wins)
  const ambiguous = new Set();
  for (const [, entry] of assetStore.byHash) {
    if (entry.ext !== 'svg' && entry.mimeType !== 'image/svg+xml') continue;
    for (const [symId, html] of extractSvgSymbols(entry.buf.toString('utf8'))) {
      if (!catalog.has(symId)) catalog.set(symId, html);
      else if (catalog.get(symId) !== html) ambiguous.add(symId);
    }
  }
  // A name that means different drawings in different files (e.g. "icon" in single-icon files)
  // cannot be guessed by name: leave such refs unresolved rather than show a wrong icon.
  for (const id of ambiguous) catalog.delete(id);
  return catalog;
}

// Build per-SVG sprite rewrite context: scans all descendant <use> elements
// and returns { rewrites: Map, defsHtml: string }.
// Handles both asset:hash#id refs (sprite captured) and live https:// refs (sprite absent).
// symbolCatalog: flat Map<symbolId, svgText> for cross-sprite fallback.
// Outer HTML of the element with this id in an SVG file (null if absent).
function svgElementById(svgText, id) {
  if (!svgText || !id) return null;
  const start = svgText.search(new RegExp(`<[\\w:-]+\\b[^>]*\\sid="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  if (start < 0) return null;
  const tag = svgText.slice(start + 1).match(/^[\w:-]+/)[0];
  const open = svgText.indexOf('>', start);
  if (svgText[open - 1] === '/') return svgText.slice(start, open + 1);
  const re = new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, 'g');
  re.lastIndex = open + 1;
  for (let depth = 1, m; (m = re.exec(svgText));) {
    if (m[1]) depth--; else if (!m[2]) depth++;
    if (!depth) return svgText.slice(start, m.index + m[0].length);
  }
  return null;
}

function buildSvgSpriteCtx(svgNode, svgSymbolMap, symbolCatalog, svgFiles) {
  const rewrites    = new Map(); // ref-value → "#id" or ""
  const symbolParts = [];
  const seenSymbols = new Set();

  function walk(n) {
    if (!n || n.type !== 2) return;
    if (n.tag === 'use') {
      for (const attr of ['href', 'xlink:href']) {
        const v = n.attrs?.[attr];
        if (!v || !v.includes('#')) continue;
        if (rewrites.has(v)) continue;

        if (v.startsWith('asset:')) {
          const rest = v.slice(6);
          const sep  = rest.indexOf('#');
          const hash = rest.slice(0, sep);
          const sym  = rest.slice(sep + 1);
          // a <symbol>, or any other element with that id (single-icon files: <g id="icon">), which
          // <use> clones as is. The id is prefixed with the file hash: several files may use the same
          // id for different drawings on one screen ("icon"), and a page id must be unique.
          const html = svgSymbolMap?.get(hash)?.get(sym) || svgElementById(svgFiles?.get(hash), sym);
          const local = `a${hash.slice(0, 8)}-${sym}`;
          if (html && !seenSymbols.has(local)) {
            seenSymbols.add(local);
            symbolParts.push(html.replace(/^(<[\w:-]+\b[^>]*?\sid=")[^"]*"/, `$1${local}"`));
          }
          rewrites.set(v, html ? `#${local}` : '');
        } else if (v.startsWith('http') && symbolCatalog) {
          // Live sprite URL — sprite not in asset store. Try symbol catalog fallback.
          const fragIdx = v.lastIndexOf('#');
          const symId = fragIdx >= 0 ? v.slice(fragIdx + 1) : '';
          if (symId) {
            const html = symbolCatalog.get(symId);
            if (html && !seenSymbols.has(symId)) {
              seenSymbols.add(symId);
              symbolParts.push(html);
            }
            rewrites.set(v, html ? `#${symId}` : '');
          }
        }
      }
    }
    for (const c of (n.children || [])) walk(c);
  }
  walk(svgNode);

  return {
    rewrites,
    defsHtml: symbolParts.length > 0 ? `<defs>${symbolParts.join('')}</defs>` : '',
  };
}

// ---------------------------------------------------------------------------
// Preview HTML generation
// Builds a fully self-contained offline HTML with the capture DOM rendered
// inside a sandboxed iframe with restrictive CSP, using declarative shadow DOM.
// ---------------------------------------------------------------------------

// opts.level: gzip level of the page's data (an import's previews are packed right after it: a fast level suffices)
function buildPreviewHTML(normalizedCapture, assetStore, opts = {}) {
  const { viewport, dom, xmlns_map, injected_fonts } = normalizedCapture;

  // Build asset lookup: hash → data: URI (made on first use)
  const assetDataUris = lazyDataUris(normalizedCapture.asset_hashes, assetStore);

  // Build processed CSS map: hash → fully resolved CSS string (url() → data: URIs)
  // This covers external CSS files linked via <link rel="stylesheet">.
  const linkedCSS = new Map();
  for (const hash of (normalizedCapture.asset_hashes || [])) {
    const entry = assetStore.byHash.get(hash);
    if (entry && (entry.mimeType === 'text/css' || entry.ext === 'css')) linkedCSS.set(hash, fixCSSMojibake(entry.buf.toString('utf8')));
  }
  const usedFamily = usedFamilyTest(dom, [...linkedCSS.values(), ...(injected_fonts || [])]);
  const cssByHash = new Map();
  for (const [hash, rawCSS] of linkedCSS) cssByHash.set(hash, processRawCSS(dropUnusedFaces(rawCSS, usedFamily), assetStore));

  // Build SVG sprite symbol map for offline icon recovery
  const svgSymbolMap = buildSvgSymbolMap(assetStore);
  // Build flat symbol catalog for cross-sprite fallback (live URL refs whose sprite is absent)
  const symbolCatalog = buildSymbolCatalog(assetStore);

  // Build head injections: inserted into the capture's existing <head>, not a separate
  // wrapper document. A wrapper causes double-DOCTYPE which breaks :root/html/body CSS rules.
  const cspContent = "default-src 'none'; style-src 'unsafe-inline' data:; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
  const headInjections = [
    '<meta charset="utf-8">',
    `<meta name="viewport" content="width=${viewport.width}, height=${viewport.height}">`,
    `<meta http-equiv="Content-Security-Policy" content="${cspContent}">`,
    injected_fonts && injected_fonts.length ? `<style>\n${injected_fonts.map(fixCSSMojibake).join('\n')}\n</style>` : '',
  ].filter(Boolean).join('\n');

  // Serialize the capture DOM directly — it already contains a complete <html> document.
  const captureDoc = serializeDOM(dom, assetDataUris, xmlns_map, injected_fonts, cssByHash, svgSymbolMap, symbolCatalog, headInjections, usedFamily);

  // Compress the capture doc
  const compressed = zlib.gzipSync(Buffer.from(captureDoc, 'utf8'), opts.level ? { level: opts.level } : {});
  const b64data    = compressed.toString('base64');

  const { width, height } = viewport;
  const svgCount = captureDoc.match(/<svg/gi)?.length || 0;
  const shadowCount = captureDoc.match(/shadowrootmode/gi)?.length || 0;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Capture Preview — ${normalizedCapture.node_key}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #1a1a1a; font-family: system-ui, sans-serif; }
  #header {
    position: fixed; top: 0; left: 0; right: 0; height: 36px;
    background: #111; color: #aaa; font-size: 11px;
    display: flex; align-items: center; padding: 0 12px; gap: 16px; z-index: 100;
    border-bottom: 1px solid #333;
  }
  #header strong { color: #fff; }
  #header .badge { background: #2a2a2a; border: 1px solid #444; border-radius: 3px; padding: 2px 6px; }
  #stage {
    margin-top: 36px;
    width: 100vw;
    height: calc(100vh - 36px);
    display: flex; align-items: flex-start; justify-content: center;
    overflow: hidden;
  }
  #scaler {
    transform-origin: top center;
    width: ${width}px; height: ${height}px;
    flex-shrink: 0;
  }
  iframe {
    width: ${width}px; height: ${height}px;
    border: none; display: block;
  }
  #unresolved {
    position: fixed; bottom: 0; left: 0; right: 0;
    background: #3a1a00; color: #ffb347; font-size: 11px; padding: 6px 12px;
    display: none;
  }
</style>
</head>
<body>
<div id="header">
  <strong>${normalizedCapture.node_key}</strong>
  <span class="badge">${width}&times;${height}</span>
  <span class="badge">${svgCount} SVG</span>
  <span class="badge">${shadowCount} shadow roots</span>
  <span id="assetStatus" class="badge">assets loading…</span>
</div>
<div id="stage"><div id="scaler"><iframe id="frame" sandbox="allow-same-origin"></iframe></div></div>
<div id="unresolved" id="unresolvedBar"></div>

<script>
(function() {
  const DATA = "${b64data}";
  const UNRESOLVED = ${JSON.stringify(normalizedCapture.asset_hashes?.filter(h => !assetDataUris.has(h)) || [])};

  async function decompress(b64) {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const ds = new DecompressionStream('gzip');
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
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.length; }
    return new TextDecoder().decode(out);
  }

  function scale() {
    const avail = document.getElementById('stage').clientHeight;
    const availW = document.getElementById('stage').clientWidth;
    const scaler = document.getElementById('scaler');
    const s = Math.min(avail / ${height}, availW / ${width});
    scaler.style.transform = 'scale(' + s + ')';
    scaler.style.marginTop = (avail - ${height} * s) / 2 + 'px';
  }

  async function main() {
    const html = await decompress(DATA);
    const frame = document.getElementById('frame');
    frame.srcdoc = html;

    await new Promise(resolve => {
      frame.onload = resolve;
      setTimeout(resolve, 5000);
    });

    // restore elements the HTML parser cannot nest (factory/capture/nesting.js)
    try { (${NESTING.unnest.toString()})(frame.contentDocument); } catch {}

    try {
      const doc = frame.contentDocument;
      if (doc) {
        await doc.fonts.ready;
        const imgs = Array.from(doc.querySelectorAll('img'));
        await Promise.allSettled(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })));
      }
    } catch {}

    const resolved = ${JSON.stringify(assetDataUris.size)};
    const total = ${JSON.stringify((normalizedCapture.asset_hashes || []).length)};
    document.getElementById('assetStatus').textContent = resolved + '/' + total + ' assets';
    if (resolved < total) document.getElementById('assetStatus').style.background = '#3a1a00';

    if (UNRESOLVED.length > 0) {
      const bar = document.getElementById('unresolved');
      bar.style.display = 'block';
      bar.textContent = 'Unresolved assets (' + UNRESOLVED.length + '): ' + UNRESOLVED.slice(0, 3).join(', ') + (UNRESOLVED.length > 3 ? ' …' : '');
    }

    scale();
  }

  window.addEventListener('resize', scale);
  main().catch(e => console.error('Preview error:', e));
})();
</script>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// DOM serializer — normalized node tree → HTML string
// Handles declarative shadow DOM, SVG namespaces, void elements
// ---------------------------------------------------------------------------

function serializeDOM(node, assetDataUris, xmlnsMap, injectedFonts, cssByHash, svgSymbolMap, symbolCatalog, headInjections, usedFamily) {
  if (!node) return '';
  const injectFlag = { done: false, usedFamily };   // per-document state shared by the serializer
  return serializeNode(node, assetDataUris, xmlnsMap || {}, cssByHash || new Map(), svgSymbolMap || null, symbolCatalog || null, headInjections || '', injectFlag, null);
}

function resolveAssetRef(value, assetDataUris) {
  if (!value || typeof value !== 'string') return value;
  if (value.startsWith('asset:')) {
    const rest = value.slice(6); // hash + optional #fragment
    const fragIdx = rest.indexOf('#');
    const hash     = fragIdx >= 0 ? rest.slice(0, fragIdx) : rest;
    const fragment = fragIdx >= 0 ? rest.slice(fragIdx) : '';
    const dataUri  = assetDataUris.get(hash);
    return dataUri ? dataUri + fragment : '';
  }
  return value;
}

function escapeAttrValue(v) {
  if (v === null || v === undefined) return '';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function escapeText(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Parser-safe nesting (factory/capture/nesting.js): NEST holds the ancestor tags since the last template
// boundary; elements and text the HTML parser would re-nest or drop are emitted in <template data-nv-nest>.
let NEST = [];
function serializeNode(node, ...rest) {
  if (!node) return '';
  if (node.type === 3) { const out = serializeNodeRaw(node, ...rest); return NESTING.textNeedsWrap(node.text, NEST) ? NESTING.wrap(out) : out; }
  const isEl = node.type === 2 || (!node._shadowRoot && node.tag && node.type !== 0 && node.type !== 1 && node.type !== 5);
  if (!isEl && !node._shadowRoot) return serializeNodeRaw(node, ...rest);
  const saved = NEST;
  if (node._shadowRoot || node.is_shadow) NEST = [];                  // shadow content is parsed in its own template
  const tag = node._shadowRoot ? null : String(node.tag || 'div').toLowerCase();
  const wrapIt = !!tag && NESTING.needsWrap(tag, NEST);
  if (wrapIt) NEST = [];
  if (tag) NEST.push(tag);
  let out;
  try { out = serializeNodeRaw(node, ...rest); } finally { if (tag) NEST.pop(); NEST = saved; }
  return wrapIt ? NESTING.wrap(out) : out;
}

function serializeNodeRaw(node, assetDataUris, xmlnsMap, cssByHash, svgSymbolMap, symbolCatalog, headInjections, injectFlag, spriteCtx) {
  if (!node) return '';
  const ser = c => serializeNode(c, assetDataUris, xmlnsMap, cssByHash, svgSymbolMap, symbolCatalog, headInjections, injectFlag, spriteCtx);

  // Document
  if (node.type === 0) {
    return (node.children || []).map(ser).join('');
  }

  // DOCTYPE
  if (node.type === 1) {
    return '<!DOCTYPE html>';
  }

  // Text node — CSS text nodes are handled by the style branch below; plain text is escaped.
  if (node.type === 3) {
    return escapeText(node.text || '');
  }

  // Type 5 — Lit marker comments
  if (node.type === 5) {
    const safe = (node.text || '').replace(/--/g, '- -');
    return `<!--${safe}-->`;
  }

  // Shadow root (special type from some snapshot formats)
  if (node._shadowRoot) {
    const inner = (node.children || []).map(ser).join('');
    return `<template shadowrootmode="open">${inner}</template>`;
  }

  // Element (type 2)
  const tag = node.tag || 'div';

  // <link rel="stylesheet"> — inline as <style> with fully resolved CSS.
  // This ensures @font-face and url() refs in external CSS files are embedded.
  if (tag === 'link') {
    const attrs = node.attrs || {};
    const rel  = (attrs.rel || '').toLowerCase();
    const href = attrs.href || '';
    if (rel === 'stylesheet' && href.startsWith('asset:')) {
      const hash = href.slice(6);
      const css  = cssByHash.get(hash);
      if (css !== undefined) {
        return `<style data-capture-id="${attrs['data-capture-id'] || ''}">${css}</style>`;
      }
      return `<style data-capture-id="${attrs['data-capture-id'] || ''}">/* unresolved: ${hash.slice(0, 16)} */</style>`;
    }
    // Non-stylesheet link (favicon etc.) — blank live external hrefs to avoid offline fetches
    const resolvedHref = href.startsWith('asset:')
      ? resolveAssetRef(href, assetDataUris)
      : (href.startsWith('http') ? '' : href);
    const otherAttrs = Object.entries(attrs)
      .map(([k, v]) => {
        if (k === 'href') return ` href="${escapeAttrValue(resolvedHref)}"`;
        return v === null ? ` ${k}` : ` ${k}="${escapeAttrValue(resolveAssetRef(String(v), assetDataUris))}"`;
      })
      .join('');
    return `<link${otherAttrs}>`;
  }

  // Build attribute string — targeted handling for <use> sprite refs and inline styles
  let attrStr = '';
  if (node.attrs) {
    for (const [k, v] of Object.entries(node.attrs)) {
      if (v === null || v === undefined) {
        attrStr += ` ${k}`;
      } else {
        const sv = String(v);
        let resolved;
        if (tag === 'use' && (k === 'href' || k === 'xlink:href')) {
          if (sv.startsWith('asset:') && sv.includes('#') && spriteCtx) {
            // SVG sprite ref in asset store: use inlined local fragment or blank if symbol missing
            resolved = spriteCtx.rewrites.has(sv) ? spriteCtx.rewrites.get(sv) : '';
          } else if (sv.startsWith('http') && spriteCtx?.rewrites.has(sv)) {
            // Live URL resolved via symbol catalog fallback
            resolved = spriteCtx.rewrites.get(sv);
          } else if (sv.startsWith('http')) {
            // Live external sprite URL — no catalog match, blank for offline isolation
            resolved = '';
          } else {
            resolved = resolveAssetRef(sv, assetDataUris);
          }
        } else if (k === 'style') {
          // Inline style: resolve asset: refs and blank any remaining live URLs
          resolved = sv
            .replace(/asset:([a-f0-9]{64})/g, (_, h) => assetDataUris.get(h) || '')
            .replace(/url\(\s*['"]?https?:\/\/[^)'"]+['"]?\s*\)/g, 'url("")');
        } else {
          resolved = resolveAssetRef(sv, assetDataUris);
        }
        attrStr += ` ${k}="${escapeAttrValue(resolved)}"`;
      }
    }
  }

  // Add xmlns for SVG/MathML — xmlnsMap has numeric keys e.g. {"1":"http://www.w3.org/2000/svg"}
  if (node.xmlns != null && !attrStr.includes(' xmlns=')) {
    const nsUri = (xmlnsMap && xmlnsMap[String(node.xmlns)]) || String(node.xmlns);
    attrStr += ` xmlns="${escapeAttrValue(nsUri)}"`;
  }

  // Shadow host: inject shadow root template as first child
  let shadowTemplate = '';
  if (node.is_shadow_host) {
    const shadowChildren = (node.children || []).filter(c => c._shadowRoot || c.is_shadow);
    if (shadowChildren.length > 0) {
      shadowTemplate = `<template shadowrootmode="open">${shadowChildren.map(ser).join('')}</template>`;
    }
  }

  // Filter out shadow nodes that were placed in template
  const regularChildren = node.is_shadow_host
    ? (node.children || []).filter(c => !c._shadowRoot && !c.is_shadow)
    : (node.children || []);

  // Void elements
  if (VOID_ELEMENTS.has(tag)) {
    return `<${tag}${attrStr}>`;
  }

  // Style element: emit raw CSS without HTML-escaping. Unescape HTML entities that
  // rrweb may have encoded in textContent (e.g. &gt; → >, &amp; → &).
  // Applied to both is_style-flagged nodes and any <style> lacking the flag.
  if (node.is_style || tag === 'style') {
    const cssContent = (node.children || [])
      .map(c => {
        if (c.type === 3) {
          const raw = dropUnusedFaces(c.text || '', injectFlag && injectFlag.usedFamily);
          // live URLs left in CSS text (assets absent from the recording) are blanked: the deliverable stays offline
          const resolved = fixCSSMojibake(raw.replace(/asset:([a-f0-9]{64})/g, (_, h) => assetDataUris.get(h) || '')
            .replace(/url\(\s*(['"]?)https?:\/\/[^)'"]+\1\s*\)/g, 'url("")'));
          return unescapeHtmlEntities(resolved);
        }
        return ser(c);
      })
      .join('');
    return `<${tag}${attrStr}>${cssContent}</${tag}>`;
  }

  // Head element: inject charset, viewport, CSP meta, and injected fonts once.
  // This replaces the previous outer-document-wrapper approach.
  if (tag === 'head' && headInjections && injectFlag && !injectFlag.done) {
    injectFlag.done = true;
    const childHtml = headInjections + '\n' + regularChildren.map(ser).join('');
    return `<${tag}${attrStr}>${childHtml}</${tag}>`;
  }

  // SVG element: build per-SVG sprite context, inject <defs> with inlined symbols
  if (tag === 'svg' && svgSymbolMap) {
    const ctx = buildSvgSpriteCtx(node, svgSymbolMap, symbolCatalog, svgSymbolMap?.files);
    const serSvg = c => serializeNode(c, assetDataUris, xmlnsMap, cssByHash, svgSymbolMap, symbolCatalog, headInjections, injectFlag, ctx);
    const childHtml = ctx.defsHtml + shadowTemplate + regularChildren.map(serSvg).join('');
    return `<${tag}${attrStr}>${childHtml}</${tag}>`;
  }

  const childHtml = shadowTemplate + regularChildren.map(ser).join('');

  return `<${tag}${attrStr}>${childHtml}</${tag}>`;
}

module.exports = { buildPreviewHTML };
